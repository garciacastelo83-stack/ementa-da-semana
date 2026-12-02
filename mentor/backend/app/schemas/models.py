"""Esquemas de validação dos pedidos (limites de tamanho incluídos)."""
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class Msg(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=8000)


class Passage(BaseModel):
    text: str = Field(max_length=6000)
    ref: Optional[str] = Field(default=None, max_length=80)


class Definition(BaseModel):
    term: str = Field(max_length=200)
    def_: str = Field(alias="def", max_length=2000)
    ref: Optional[str] = Field(default=None, max_length=80)


class LessonContext(BaseModel):
    title: str = Field(max_length=300)
    subject: Optional[str] = Field(default=None, max_length=200)
    education_level: Optional[str] = Field(default=None, max_length=120)
    keywords: List[str] = Field(default_factory=list, max_length=60)
    definitions: List[Definition] = Field(default_factory=list, max_length=40)
    passages: List[Passage] = Field(default_factory=list, max_length=12)


class TutorRequest(BaseModel):
    lesson: LessonContext
    messages: List[Msg] = Field(min_length=1, max_length=30)
    profile_level: Optional[str] = None


class MasteryRequest(BaseModel):
    concept: str = Field(max_length=400)
    explanation: str = Field(min_length=10, max_length=12000)
    reference_text: str = Field(default="", max_length=20000)
    expected_keywords: List[str] = Field(default_factory=list, max_length=30)
    education_level: Optional[str] = None
    profile_level: Optional[str] = None


class AssessmentRequest(BaseModel):
    title: str = Field(max_length=300)
    text: str = Field(min_length=50, max_length=60000)
    count: int = Field(default=6, ge=1, le=20)
    types: List[str] = Field(default_factory=lambda: ["practical", "case_study", "open"])
    levels: List[int] = Field(default_factory=lambda: [2, 3, 4])
    education_level: Optional[str] = None
    profile_level: Optional[str] = None


class AnswerItem(BaseModel):
    question_id: str = Field(max_length=80)
    answer: str = Field(max_length=8000)


class AnswersRequest(BaseModel):
    answers: List[AnswerItem] = Field(max_length=50)


class AnalyseRequest(BaseModel):
    task: Literal["summary", "concept", "analysis"] = "summary"
    title: str = Field(default="", max_length=300)
    text: Optional[str] = Field(default=None, max_length=60000)
    level: int = Field(default=1, ge=1, le=3)
    term: Optional[str] = Field(default=None, max_length=200)
    definition: Optional[str] = Field(default=None, max_length=3000)
    context: Optional[str] = Field(default=None, max_length=12000)
    education_level: Optional[str] = None
    profile_level: Optional[str] = None


class ResearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=500)
    education_level: Optional[str] = None
    profile_level: Optional[str] = None


class FetchUrlRequest(BaseModel):
    url: str = Field(max_length=2000)

    @field_validator("url")
    @classmethod
    def http_only(cls, v):
        if not v.lower().startswith(("http://", "https://")):
            raise ValueError("Endereço inválido.")
        return v


class MediaRequest(BaseModel):
    title: str = Field(max_length=300)
    text: str = Field(min_length=20, max_length=60000)
    mode: Literal["short", "deep"] = "short"
    education_level: Optional[str] = None


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)


class ProfileCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)
    education_level: Optional[str] = Field(default=None, max_length=120)
    is_minor: bool = False
    guardian_consent: bool = False
    preferences: dict = Field(default_factory=dict)


class SyncRequest(BaseModel):
    profile_id: str = Field(max_length=80)
    items: List[dict] = Field(max_length=500)
