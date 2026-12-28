# From the quiz to a plan

Answers stay in the browser. The server only gets tags and how much each thing counts, and it keeps nothing. While the quiz is open it asks for matches after each answer to show the two closest jobs, and asks once more for the result.

```mermaid
sequenceDiagram
  participant Visitor
  participant Quiz
  participant Frame
  participant Storage
  participant Matches
  participant Ranking
  participant Plan
  Visitor->>Quiz: answer a question
  Quiz->>Matches: tags so far
  Matches-->>Quiz: the two closest jobs
  Visitor->>Quiz: the eighth answer
  Quiz->>Frame: finish
  Frame->>Storage: save answers
  Frame->>Matches: tags and weights
  Matches->>Ranking: 20 jobs with their figures
  alt no figures to rank by
    Ranking-->>Frame: 422 and the reason
    Frame-->>Visitor: what went wrong, and Try again
  else ranked
    Ranking-->>Frame: jobs in order, with reasons
    Frame-->>Visitor: the two best fits, then the next
  end
  Visitor->>Frame: choose up to three
  Frame->>Storage: save the choices
  Frame->>Plan: the first choice is the plan
  %% Visitor = outside
  %% Quiz = apps/web/src/QuizPage.tsx#QuizPage
  %% Frame = apps/web/src/App.tsx#App
  %% Storage = apps/web/src/store.ts#usePreferences
  %% Matches = apps/web/api/main.py#matches
  %% Ranking = apps/web/api/ranking.py#rank_careers
  %% Plan = apps/web/src/MyPlan.tsx#MyPlan
```
