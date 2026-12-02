"""Testes de API, autenticação, permissões, validação e processamento documental."""
import io
import time

import jwt
import pytest

from app.core.config import reset_settings
from app.core.security import limiter

LESSON = {"title": "A Célula", "education_level": "Ensino Secundário", "keywords": ["mitocôndria"],
          "definitions": [{"term": "Mitocôndria", "def": "Organelo da respiração celular.", "ref": "p. 2"}],
          "passages": [{"text": "As mitocôndrias produzem ATP.", "ref": "p. 2"}]}


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["ai_ready"] is True and r.json()["app"] == "MENTOR IA"


def test_openapi_documentation(client):
    paths = client.get("/openapi.json").json()["paths"]
    for p in ["/tutor/chat", "/mastery/evaluate", "/assessments", "/documents/upload", "/lessons/analyse", "/profiles/{profile_id}/progress"]:
        assert p in paths


def test_auth_required(client):
    r = client.post("/tutor/chat", json={"lesson": LESSON, "messages": [{"role": "user", "content": "Olá"}]}, headers={"Authorization": "Bearer errado"})
    assert r.status_code == 401
    r = client.post("/tutor/chat", json={"lesson": LESSON, "messages": [{"role": "user", "content": "Olá"}]}, headers={"Authorization": ""})
    assert r.status_code == 401


def test_supabase_jwt(monkeypatch, fake_ai):
    monkeypatch.setenv("SUPABASE_JWT_SECRET", "segredo-jwt-de-teste-com-32-caracteres!")
    monkeypatch.delenv("FAMILY_ACCESS_CODE", raising=False)
    reset_settings(); limiter.hits.clear()
    from fastapi.testclient import TestClient
    from app.main import app
    c = TestClient(app)
    good = jwt.encode({"sub": "user-1", "aud": "authenticated", "exp": int(time.time()) + 600}, "segredo-jwt-de-teste-com-32-caracteres!", algorithm="HS256")
    bad = jwt.encode({"sub": "user-1", "aud": "authenticated", "exp": int(time.time()) - 10}, "segredo-jwt-de-teste-com-32-caracteres!", algorithm="HS256")
    body = {"lesson": LESSON, "messages": [{"role": "user", "content": "Olá"}]}
    assert c.post("/tutor/chat", json=body, headers={"Authorization": "Bearer " + good}).status_code == 200
    assert c.post("/tutor/chat", json=body, headers={"Authorization": "Bearer " + bad}).status_code == 401
    # dados exigem Supabase configurado
    assert c.get("/profiles", headers={"Authorization": "Bearer " + good}).status_code == 503
    reset_settings()


def test_family_code_cannot_access_database(client, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://exemplo.supabase.co"); monkeypatch.setenv("SUPABASE_ANON_KEY", "anon")
    reset_settings()
    r = client.get("/profiles")
    assert r.status_code == 403  # isolamento: sem identidade de utilizador não há acesso a dados


def test_tutor_filters_invented_references(client, fake_ai):
    r = client.post("/tutor/chat", json={"lesson": LESSON, "messages": [{"role": "user", "content": "Para que serve a mitocôndria?"}]})
    assert r.status_code == 200
    d = r.json()
    assert d["sources"] == ["p. 2"]  # "p. 99" não existe no material e é descartada
    assert "MATERIAL DO ESTUDANTE" in fake_ai.calls[0]["system"] and "português de Portugal" in fake_ai.calls[0]["system"]


def test_mastery_evaluate_clamps_and_parses_code_fences(client):
    r = client.post("/mastery/evaluate", json={"concept": "Mitocôndria", "explanation": "A mitocôndria é a central de energia da célula porque faz a respiração.", "reference_text": "…"})
    d = r.json()
    assert r.status_code == 200 and d["mastery_demonstrated"] is True and d["criteria"]["Exemplos"] == 1.0 and d["missing_keywords"] == ["ATP"]


def test_assessment_discards_incoherent_questions(client):
    r = client.post("/assessments", json={"title": "Revolução Industrial", "text": "A máquina a vapor transformou a indústria. " * 5, "count": 5})
    qs = r.json()["questions"]
    assert [q["prompt"] for q in qs] == ["Qual?", "Analisa o caso"]


def test_lessons_analyse_summary_and_concept(client):
    assert client.post("/lessons/analyse", json={"task": "summary", "title": "T", "text": "Texto da aula com conteúdo suficiente.", "level": 2}).json()["text"].startswith("Resumo")
    c = client.post("/lessons/analyse", json={"task": "concept", "term": "célula"}).json()
    assert c["synonyms"] == ["sinónimo"] and c["external"] is True
    assert client.post("/lessons/analyse", json={"task": "summary"}).status_code == 422


def test_research_drops_nonexistent_sources(client, monkeypatch):
    from app.services.research import sources
    async def wiki(q, lang="pt", n=3):
        return [{"title": "Revolução Industrial", "url": "https://pt.wikipedia.org/wiki/Revolu%C3%A7%C3%A3o_Industrial", "publisher": "Wikipédia", "kind": "enciclopédia", "text": "..."}]
    async def oa(q, n=3):
        return []
    monkeypatch.setattr(sources, "wikipedia", wiki); monkeypatch.setattr(sources, "openalex", oa)
    d = client.post("/research", json={"query": "Explica as causas da Revolução Industrial."}).json()
    assert len(d["sections"][0]["paragraphs"]) == 1 and d["sources"][0]["url"].startswith("https://pt.wikipedia.org")


def test_video_script_and_render_status(client):
    d = client.post("/lessons/l1/video", json={"title": "Aula", "text": "Conteúdo suficiente para um guião de vídeo.", "mode": "short"}).json()
    assert d["script"]["chapters"] and d["render"]["status"] == "not_configured"


def test_validation_errors_in_portuguese(client):
    r = client.post("/mastery/evaluate", json={"concept": "x", "explanation": "curto"})
    assert r.status_code == 422 and "Pedido inválido" in r.json()["detail"]


def test_rate_limit(client, monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_PER_MINUTE", "3"); reset_settings(); limiter.hits.clear()
    codes = [client.get("/documents/xyz").status_code for _ in range(5)]
    assert 429 in codes


# ---------- processamento documental ----------
def _docx():
    import docx
    d = docx.Document(); d.add_heading("Fotossíntese", 1); d.add_paragraph("A fotossíntese é o processo de produção de glicose.")
    b = io.BytesIO(); d.save(b); return b.getvalue()


def _pptx():
    from pptx import Presentation
    p = Presentation(); s = p.slides.add_slide(p.slide_layouts[1]); s.shapes.title.text = "Causas"; s.placeholders[1].text = "O vapor aumentou a produção."
    b = io.BytesIO(); p.save(b); return b.getvalue()


def _pdf():
    from reportlab.pdfgen import canvas
    b = io.BytesIO(); c = canvas.Canvas(b); c.drawString(72, 750, "A celula e a unidade basica da vida."); c.showPage(); c.drawString(72, 750, "Pagina dois."); c.save(); return b.getvalue()


@pytest.mark.parametrize("name,maker,expect", [("a.docx", _docx, "Fotossíntese"), ("b.pptx", _pptx, "Causas"), ("c.pdf", _pdf, "unidade basica")])
def test_upload_extracts_with_references(client, name, maker, expect):
    r = client.post("/documents/upload", files={"file": (name, maker())})
    assert r.status_code == 200, r.text
    d = r.json()
    assert any(expect in b["text"] for b in d["blocks"]) and all("ref" in b for b in d["blocks"])
    if name.endswith(".pdf"):
        assert {b["ref"] for b in d["blocks"]} >= {"p. 1", "p. 2"}


def test_upload_rejects_fake_and_dangerous_files(client):
    assert client.post("/documents/upload", files={"file": ("x.pdf", b"isto nao e um pdf")}).status_code == 422
    assert client.post("/documents/upload", files={"file": ("x.exe", b"MZ....")}).status_code == 415
    assert client.post("/documents/upload", files={"file": ("x.docx", b"PK\x03\x04lixo")}).status_code == 422
    assert client.post("/documents/upload", files={"file": ("vazio.txt", b"")}).status_code == 422


def test_upload_size_limit(client, monkeypatch):
    monkeypatch.setenv("MAX_UPLOAD_MB", "1"); reset_settings()
    r = client.post("/documents/upload", files={"file": ("g.txt", b"a" * (1024 * 1024 + 10))})
    assert r.status_code == 413


def test_fetch_url_blocks_internal_addresses(client):
    assert client.post("/documents/fetch-url", json={"url": "http://127.0.0.1:8000/x"}).status_code == 400
    assert client.post("/documents/fetch-url", json={"url": "ftp://exemplo.com"}).status_code == 422


def test_profile_minor_requires_consent(client, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://exemplo.supabase.co"); monkeypatch.setenv("SUPABASE_ANON_KEY", "anon"); reset_settings()
    r = client.post("/profiles", json={"display_name": "Leo", "is_minor": True, "guardian_consent": False})
    assert r.status_code == 422


def test_no_ai_configured_returns_clear_error(monkeypatch):
    from app.services.ai.base import set_provider
    set_provider(None)
    monkeypatch.setenv("AI_PROVIDER", "none"); monkeypatch.delenv("FAMILY_ACCESS_CODE", raising=False); monkeypatch.delenv("SUPABASE_JWT_SECRET", raising=False)
    reset_settings(); limiter.hits.clear()
    from fastapi.testclient import TestClient
    from app.main import app
    r = TestClient(app).post("/mastery/evaluate", json={"concept": "x", "explanation": "uma explicação suficiente"})
    assert r.status_code == 503 and "não está configurada" in r.json()["detail"]
    reset_settings()
