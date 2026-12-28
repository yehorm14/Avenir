"""Same-origin production UI plus both API layers, using one contract envelope."""

from __future__ import annotations

import inspect
import os
from functools import wraps
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse
from fastapi.routing import APIRoute
from fastapi.staticfiles import StaticFiles
from starlette.middleware.gzip import GZipMiddleware

from avenir_api.app import create_app
from avenir_api.envelope import ok
from avenir_api.routes_read import ERROR_RESPONSES
from avenir_contracts import Envelope, KeywordSuggester, SnapshotAds, TemplateExplanation

from .main import CATALOGUE_PATH, catalogue
from .main import app as experience
from .product_data import product_data


def _experience_endpoint(endpoint, sources):
    @wraps(endpoint)
    def wrapped(*args, **kwargs):
        return ok(endpoint(*args, **kwargs), sources)

    # Resolve forward annotations against their original module, not this wrapper.
    wrapped.__signature__ = inspect.signature(endpoint, eval_str=True)
    return wrapped


experience_router = APIRouter(tags=["Experience"], responses=ERROR_RESPONSES)


@experience_router.get(CATALOGUE_PATH, response_model=Envelope[list[dict]])
def production_catalogue(request: Request):
    return ok(catalogue(), request.app.state.data.statuses)


def _env_flag(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in {"1", "true", "yes"}


def create_application(web_dir: Path | None = None):
    # The public app never exposes the unauthenticated, process-wide demo switches unless asked to.
    app = create_app(
        data=product_data(),
        ads=SnapshotAds(),
        writer=TemplateExplanation(),
        suggester=KeywordSuggester(),
        demo_controls=_env_flag("AVENIR_DEMO_CONTROLS"),
    )
    app.title = "Avenir API"
    app.version = "1.1.0"
    app.description = "Career discovery, sourced evidence and deterministic decision comparisons. No API key is required."
    app.include_router(experience_router)
    for route in experience.routes:
        if isinstance(route, APIRoute) and route.path.startswith("/api/") and route.path != CATALOGUE_PATH:
            app.add_api_route(
                route.path,
                _experience_endpoint(route.endpoint, app.state.data.statuses),
                methods=sorted(route.methods),
                response_model=Envelope[route.response_model or Any],
                responses=ERROR_RESPONSES,
                tags=["Experience"],
                name=route.name,
            )
    app.add_middleware(GZipMiddleware, minimum_size=1000)

    @app.middleware("http")
    async def browser_headers(request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-Frame-Options"] = "DENY"
        # Without this, browsers keep an old page for hours after a release. Files in /assets/ change name instead.
        if not request.url.path.startswith("/assets/"):
            response.headers.setdefault("Cache-Control", "no-cache")
        return response

    built_web = web_dir if web_dir is not None else Path(__file__).resolve().parents[1] / "dist"
    if (built_web / "index.html").is_file():
        app.mount("/", StaticFiles(directory=built_web, html=True), name="web")
    else:

        @app.get("/", include_in_schema=False)
        def build_needed():
            return HTMLResponse(
                "<h1>Avenir API is ready</h1><p>Build the web app with npm run build in apps/web, then restart.</p>",
                status_code=503,
            )

    return app


app = create_application()
