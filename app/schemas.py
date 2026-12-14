from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class RoleSearchSpec(BaseModel):
    role_title: str
    hh_query: str
    english_positions: list[str] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    min_experience_years: int | None = None
    max_experience_years: int | None = None
    hh_experience: (
        Literal["noExperience", "between1And3", "between3And6", "moreThan6"] | None
    ) = None
    remote: bool | None = None
    location: str | None = None
    max_salary: int | None = None


class DeepSeekAgentResult(BaseModel):
    reply: str
    ready: bool = False
    roles: list[RoleSearchSpec] = Field(default_factory=list)


class ChatResponse(BaseModel):
    session_id: str
    prompt: str
    reply: str
    ready_for_search: bool
    roles: list[RoleSearchSpec] = Field(default_factory=list)
    history_length: int


class ChatMessageRead(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime


class CandidateCard(BaseModel):
    id: str
    full_name: str
    position: str
    experience_years: float | None = None
    location: str | None = None
    work_modes: list[str] = Field(default_factory=list)
    salary: str | None = None
    skills: list[str] = Field(default_factory=list)
    matched_skills: list[str] = Field(default_factory=list)
    match_score: int | None = None
    about: str | None = None
    contacts: dict[str, str | None] = Field(default_factory=dict)
    source_url: str | None = None


class RoleCandidatesResult(BaseModel):
    role_title: str
    query_used: RoleSearchSpec
    found_total: int
    candidates: list[CandidateCard]


class TeamSearchResponse(BaseModel):
    session_id: str
    mode: Literal["test", "real"]
    roles_count: int
    results: list[RoleCandidatesResult]
