from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class Task(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: Optional[str] = None
    title: str = ""
    status: str = "TODO"
    storyPoints: Optional[float] = None
    assignee: Optional[str] = None
    priority: Optional[str] = None
    dueDate: Optional[str] = None
    sprintId: Optional[str] = None
    createdAt: Optional[str] = None
    updatedAt: Optional[str] = None
    completedAt: Optional[str] = None
    blocked: Optional[bool] = None


class Sprint(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: Optional[str] = None
    name: str = ""
    startDate: Optional[str] = None
    endDate: Optional[str] = None
    status: Optional[str] = None
    goal: Optional[str] = None


class PastSprint(BaseModel):
    """A finished sprint, used as history."""
    name: str = ""
    plannedPoints: float = Field(ge=0)
    completedPoints: float = Field(ge=0)


class CompletedTask(BaseModel):
    storyPoints: float = Field(ge=0)
    cycleDays: float = Field(ge=0)


class SprintRequest(BaseModel):
    sprint: Sprint
    tasks: list[Task] = Field(default_factory=list, max_length=5000)
    history: list[PastSprint] = Field(default_factory=list, max_length=200)
    today: Optional[str] = None  # ISO date; defaults to the current UTC date


class ProjectRequest(BaseModel):
    tasks: list[Task] = Field(default_factory=list, max_length=5000)
    sprints: list[Sprint] = Field(default_factory=list, max_length=500)
    today: Optional[str] = None


class EstimateRequest(BaseModel):
    storyPoints: float = Field(ge=0)
    history: list[CompletedTask] = Field(default_factory=list, max_length=5000)


class EvaluateRequest(BaseModel):
    history: list[PastSprint] = Field(default_factory=list, max_length=200)


class AssistantRequest(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    tasks: list[Task] = Field(default_factory=list, max_length=5000)
    sprints: list[Sprint] = Field(default_factory=list, max_length=500)
    today: Optional[str] = None
