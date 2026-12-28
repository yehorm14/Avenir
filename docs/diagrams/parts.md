# The parts

One process serves the pages and both sets of addresses. All figures come from files in the repo that are read once at the start, so the app works with no keys and no network.

```mermaid
flowchart LR
  Browser --> Server
  Server --> Endpoints
  Server --> DecisionApi
  Endpoints --> Ranking
  Endpoints --> Chatbot
  DecisionApi --> Rules
  Endpoints --> Evidence
  DecisionApi --> Records
  Records --> Evidence
  Chatbot -. only with a key .-> Model
  %% Browser = apps/web/src/App.tsx#App
  %% Server = apps/web/api/application.py#create_application
  %% Endpoints = apps/web/api/main.py
  %% DecisionApi = services/api/avenir_api/app.py#create_app
  %% Ranking = apps/web/api/ranking.py#rank_careers
  %% Chatbot = apps/web/api/guide_llm.py#tool_reply
  %% Rules = packages/decision/avenir_decision/recommend.py#recommend
  %% Records = packages/contracts/avenir_contracts/data.py#load_data
  %% Evidence = packages/ml/pathfinder_ml/api.py#ML
  %% Model = outside
```
