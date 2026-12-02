import json
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.config import reset_settings  # noqa: E402
from app.core.security import limiter  # noqa: E402
from app.services.ai.base import AIProvider, set_provider  # noqa: E402


class FakeAI(AIProvider):
    """Fornecedor simulado APENAS para testes automáticos: devolve respostas fixas e regista os pedidos."""
    name = "fake"
    model = "fake-1"

    def __init__(self):
        self.calls = []

    @property
    def ready(self):
        return True

    async def complete(self, system, messages, json_mode=False, max_tokens=1800):
        self.calls.append({"system": system, "messages": messages})
        if "Tarefa: responder às perguntas" in system:
            return json.dumps({"reply": "A mitocôndria produz energia.", "sources": ["p. 2", "p. 99"], "used_external_knowledge": False})
        if "Tarefa: avaliar a explicação" in system:
            return "```json\n" + json.dumps({"score": 0.82, "verdict": "Explicação sólida", "mastery_demonstrated": True,
                                              "criteria": {"Clareza": 0.9, "Exemplos": 1.2}, "correct": ["Relacionou respiração e energia"],
                                              "incomplete": [], "misconceptions": [], "missing_keywords": ["ATP"], "to_review": ["ATP"]}) + "\n```"
        if "Tarefa: criar perguntas" in system:
            return json.dumps({"questions": [
                {"type": "mcq", "level": 0, "prompt": "Qual?", "options": ["A", "B"], "answer": "A", "explanation": "Porque sim"},
                {"type": "mcq", "level": 0, "prompt": "Incoerente", "options": ["A", "B"], "answer": "C"},
                {"type": "case_study", "level": 3, "prompt": "Analisa o caso", "stem": "Uma fábrica…", "model_answer": "…", "expected_keywords": ["vapor"]}]})
        if "Tarefa: redigir um resumo" in system:
            return json.dumps({"text": "Resumo de teste [p. 1]"})
        if "Tarefa: para o conceito" in system:
            return json.dumps({"simple": "Explicação simples", "synonyms": ["sinónimo"], "example": "ex", "application": "ap", "external": True})
        if "Tarefa: produzir uma explicação organizada" in system:
            return json.dumps({"sections": [{"title": "Causas", "paragraphs": [{"text": "Facto", "kind": "fact", "source": 1}, {"text": "Inventado", "kind": "fact", "source": 9}]}], "limitations": ""})
        if "Tarefa: escrever o guião" in system:
            return json.dumps({"title": "Vídeo", "chapters": [{"title": "Intro", "narration": "Olá", "slides": [], "subtitles": []}], "duration_minutes": 4})
        return "{}"


@pytest.fixture()
def fake_ai():
    f = FakeAI()
    set_provider(f)
    yield f
    set_provider(None)


@pytest.fixture()
def client(monkeypatch, fake_ai):
    for k in ["FAMILY_ACCESS_CODE", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_JWT_SECRET"]:
        monkeypatch.delenv(k, raising=False)
    monkeypatch.setenv("FAMILY_ACCESS_CODE", "codigo-de-teste-123")
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "1000")
    reset_settings()
    limiter.hits.clear()
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    c.headers.update({"Authorization": "Bearer codigo-de-teste-123"})
    yield c
    reset_settings()
