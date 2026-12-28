"""Exercise the assembled same-origin product, including the team's canonical API."""

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))


@pytest.fixture(scope="module")
def client():
    from api.application import app

    return TestClient(app)


def test_experience_api_uses_the_contract_envelope_and_real_sources(client):
    response = client.get("/api/bootstrap")
    assert response.status_code == 200
    body = response.json()
    assert body["ok"] and body["error"] is None
    assert len(body["data"]["careers"]) == 21
    assert body["meta"]["request_id"] == response.headers["X-Request-ID"]
    assert body["meta"]["sources"]


def test_catalogue_is_registered_once_with_the_production_envelope(client):
    from api.main import app as standalone

    path = "/api/catalogue"
    # The legacy registration adds standalone endpoints to the top-level route list.
    assert not any(getattr(route, "path", None) == path and route.name == "catalogue" for route in client.app.routes)
    raw = TestClient(standalone).get(path)
    response = client.get(path)
    assert raw.status_code == response.status_code == 200
    body = response.json()
    assert body["ok"] and body["error"] is None
    assert body["data"] == raw.json()
    assert body["meta"]["request_id"] == response.headers["X-Request-ID"]
    assert body["meta"]["sources"] == client.get("/api/bootstrap").json()["meta"]["sources"]
    schema = client.get("/openapi.json").json()
    response_schema = schema["paths"][path]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
    assert "Envelope" in response_schema["$ref"]


def test_both_api_layers_share_validation_and_not_found_errors(client):
    for path in ("/api/careers/9999", "/api/v1/careers/9999"):
        response = client.get(path)
        assert response.status_code == 404
        assert response.json()["error"]["code"] == "NOT_FOUND"
    invalid = client.post("/api/discovery", json={"mode": "bad"})
    assert invalid.status_code == 422
    assert invalid.json()["ok"] is False
    assert invalid.json()["error"]["code"] == "VALIDATION_ERROR"
    assert invalid.json()["error"]["details"]


def test_production_decision_flow_works_without_keys_or_llm(client):
    response = client.post(
        "/api/v1/recommendations",
        json={
            "profile": {"interests": ["maths", "art_drawing", "design", "building_spaces"], "nation": "scotland"},
            "first_idea": "architect",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["ok"]
    assert body["data"]["first_idea"]["soc2020"] == "2451"
    assert len(body["data"]["picks"]) == 3
    assert body["data"]["explanation"]["ai_written"] is False
    assert body["data"]["roadmap"]
    assert not any(source["status"] == "mock" for source in body["meta"]["sources"])


def test_openapi_describes_both_api_layers_and_consistent_envelopes(client):
    schema = client.get("/openapi.json").json()
    assert "/api/bootstrap" in schema["paths"]
    assert "/api/v1/recommendations" in schema["paths"]
    response = schema["paths"]["/api/bootstrap"]["get"]["responses"]["200"]
    assert "Envelope" in response["content"]["application/json"]["schema"]["$ref"]


def test_failed_placebo_crises_are_withheld_from_production_scoring_but_raw_evidence_survives(client):
    raw = client.get("/api/bootstrap").json()["data"]
    raw_software = next(career for career in raw["careers"] if career["soc"] == "2134")
    scored = client.app.state.data.careers["2134"].metrics
    canonical = client.get("/api/v1/careers/2134").json()["data"]["metrics"]
    for key in ("resilience_2008", "resilience_cost_of_living"):
        assert key not in scored
        assert key not in canonical
        assert raw_software["metrics"][key]["value"] is not None
    for key in ("pay_median", "demand_trend", "resilience_covid"):
        assert scored[key].value == raw_software["metrics"][key]["value"]
        assert canonical[key]["value"] == raw_software["metrics"][key]["value"]
    crisis = {crisis["key"]: crisis for crisis in raw["crises"]}
    assert crisis["gfc_2008"]["show_on_card"] is False
    assert crisis["cost_of_living"]["show_on_card"] is False
    assert crisis["covid"]["show_on_card"] is True


def test_production_static_ui_is_served_after_api_routes(tmp_path):
    from api.application import create_application

    (tmp_path / "index.html").write_text("<!doctype html><title>Avenir production</title>")
    client = TestClient(create_application(web_dir=tmp_path))
    assert "Avenir production" in client.get("/").text
    assert client.get("/api/health").json()["data"]["status"] == "ok"
    assert client.get("/health").json()["data"]["status"] == "ok"


def test_browsers_look_for_a_new_page_on_every_visit(tmp_path):
    from api.application import create_application

    (tmp_path / "index.html").write_text("<title>Avenir</title>")
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abc123.js").write_text("")
    client = TestClient(create_application(web_dir=tmp_path))
    page = client.get("/")
    assert page.headers["Cache-Control"] == "no-cache"
    again = client.get("/", headers={"If-None-Match": page.headers["ETag"]})
    assert (again.status_code, again.headers["Cache-Control"]) == (304, "no-cache")
    assert "Cache-Control" not in client.get("/assets/index-abc123.js").headers


def test_excluded_sample_inputs_lower_decision_confidence_without_changing_real_metrics(client):
    from pathfinder_ml import ML

    from avenir_contracts import ProfileIn
    from avenir_decision import score_components

    data = client.app.state.data
    evidence = ML()
    scores = score_components(ProfileIn(interests=["computers_coding"]), list(data.careers.values()), data.affinity)
    assert scores["2134"].market_risk.confidence == "low"
    for soc, career in data.careers.items():
        for key, metric in evidence.occupation(soc)["metrics"].items():
            if key in {"resilience_2008", "resilience_cost_of_living"}:
                assert key not in career.metrics
            else:
                assert career.metrics[key].value == metric["value"]
        assert not any(metric.is_mock for metric in career.metrics.values())


def test_production_app_does_not_expose_the_demo_live_switch(client):
    response = client.post("/api/v1/demo/live", json={"enabled": True})
    assert response.status_code in (404, 405)
    assert "/api/v1/demo/live" not in client.get("/openapi.json").json()["paths"]


def test_demo_controls_can_be_turned_on_explicitly(monkeypatch, tmp_path):
    from api.application import create_application

    monkeypatch.setenv("AVENIR_DEMO_CONTROLS", "1")
    app = create_application(web_dir=tmp_path)
    response = TestClient(app).post("/api/v1/demo/live", json={"enabled": False})
    assert response.status_code == 200
    assert response.json()["data"] == {"live": False}
