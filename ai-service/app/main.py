import logging

from fastapi import Depends, FastAPI

from . import analytics as an
from .models import AssistantRequest, EstimateRequest, EvaluateRequest, ProjectRequest, SprintRequest
from .security import load_token, require_service_token

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
load_token()  # fail fast when AI_SERVICE_TOKEN is missing/weak

app = FastAPI(title="SprintIQ AI Service", version="1.0.0", docs_url=None, redoc_url=None, openapi_url=None)
secured = [Depends(require_service_token)]


@app.get("/health")
def health():
    return {"status": "UP"}


@app.post("/v1/sprint/delay-risk", dependencies=secured)
def delay_risk(r: SprintRequest):
    return an.sprint_delay(r.sprint, r.tasks, r.history, r.today)


@app.post("/v1/sprint/summary", dependencies=secured)
def summary(r: SprintRequest):
    return an.sprint_summary(r.sprint, r.tasks, r.history, r.today)


@app.post("/v1/task/estimate", dependencies=secured)
def estimate(r: EstimateRequest):
    return an.estimate_task(r.storyPoints, r.history)


@app.post("/v1/evaluate/velocity-forecast", dependencies=secured)
def evaluate(r: EvaluateRequest):
    return an.evaluate_velocity_forecast(r.history)


@app.post("/v1/project/risks", dependencies=secured)
def risks(r: ProjectRequest):
    return an.project_risks(r.tasks, r.sprints, r.today)


@app.post("/v1/project/workload", dependencies=secured)
def workload(r: ProjectRequest):
    return an.workload(r.tasks)


@app.post("/v1/project/priorities", dependencies=secured)
def priorities(r: ProjectRequest):
    return an.recommend_priorities(r.tasks, r.today)


@app.post("/v1/assistant/query", dependencies=secured)
def assistant(r: AssistantRequest):
    return an.assistant(r.question, r.tasks, r.sprints, r.today)
