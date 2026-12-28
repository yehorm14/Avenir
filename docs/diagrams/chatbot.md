# Ask the chatbot

The visitor always gets an answer. Without a key, over the budget, or when a reply fails a check, it is the prepared one, and the page says which of the two it is. A model reply is shown only if each figure in it belongs to a job, a measure and a unit in the evidence.

```mermaid
sequenceDiagram
  participant Visitor
  participant Page
  participant Endpoint
  participant Limit
  participant Statistics
  participant Cache
  participant Writer
  participant Budget
  participant Model
  participant Claims
  Visitor->>Page: a question about one job
  Page->>Endpoint: question, earlier turns, quiz profile
  Endpoint->>Limit: too many from this address? then 429
  Endpoint->>Statistics: every figure of the job
  alt no key, or the text tries to change the instructions
    Endpoint-->>Page: the prepared answer
  else a key is set
    Endpoint->>Cache: the same question with the same evidence?
    alt known
      Cache-->>Page: the checked reply from before
    else new
      Endpoint->>Writer: tool_reply
      Writer->>Budget: may this call be paid for?
      Writer->>Model: question, evidence and data tools
      Model-->>Writer: a reply
      Writer->>Claims: does each figure match the evidence?
      alt all match
        Writer->>Cache: keep it
        Writer-->>Page: the model's reply and its sources
      else anything fails
        Writer-->>Page: the prepared answer
      end
    end
  end
  %% Visitor = outside
  %% Model = outside
  %% Page = apps/web/src/Guides.tsx#CareerGuide
  %% Endpoint = apps/web/api/main.py#guide
  %% Limit = apps/web/api/rate_limit.py#check
  %% Statistics = apps/web/api/evidence_pack.py#build_evidence_pack
  %% Cache = apps/web/api/guide_cache.py#load
  %% Writer = apps/web/api/guide_llm.py#tool_reply
  %% Budget = apps/web/api/budget.py#spend
  %% Claims = apps/web/api/guide_claims.py#FactBook
```
