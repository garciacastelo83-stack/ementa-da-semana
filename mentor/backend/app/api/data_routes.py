"""Endpoints de dados (Supabase com RLS): contas, perfis, aulas, respostas, progresso e sincronização."""
from fastapi import APIRouter, Depends, HTTPException

from ..core.logging import audit
from ..core.security import Caller, rate_limited
from ..database import supabase as db
from ..schemas.models import AnswersRequest, ProfileCreate, RegisterRequest, SyncRequest

router = APIRouter(tags=["Dados"])


@router.post("/auth/register", summary="Criar conta principal (responsável)")
async def register(req: RegisterRequest):
    r = await db.signup(req.email, req.password, req.display_name)
    audit("auth.register")
    return {"user_id": (r.get("user") or r).get("id"), "confirmation_required": not r.get("session")}


@router.post("/profiles", summary="Criar perfil de aprendizagem")
async def create_profile(req: ProfileCreate, caller: Caller = Depends(rate_limited)):
    if req.is_minor and not req.guardian_consent:
        raise HTTPException(status_code=422, detail="Perfis de menores exigem o consentimento do responsável.")
    row = {"owner_id": caller.user_id, "display_name": req.display_name, "education_level": req.education_level,
           "is_minor": req.is_minor, "guardian_consent": bool(req.is_minor and req.guardian_consent), "preferences": req.preferences}
    res = await db.rest(caller, "POST", "profiles", json=row)
    return res[0] if res else None


@router.get("/profiles", summary="Listar perfis da conta")
async def list_profiles(caller: Caller = Depends(rate_limited)):
    return await db.rest(caller, "GET", "profiles", params={"select": "*", "order": "created_at"})


@router.get("/lessons/{lesson_id}", summary="Obter uma aula")
async def get_lesson(lesson_id: str, caller: Caller = Depends(rate_limited)):
    rows = await db.rest(caller, "GET", "lessons", params={"id": f"eq.{lesson_id}", "select": "*"})
    if not rows:
        raise HTTPException(status_code=404, detail="Aula não encontrada.")
    return rows[0]


@router.get("/lessons/{lesson_id}/summary", summary="Resumos guardados de uma aula")
async def get_summary(lesson_id: str, level: int = 1, caller: Caller = Depends(rate_limited)):
    rows = await db.rest(caller, "GET", "summaries", params={"lesson_id": f"eq.{lesson_id}", "level": f"eq.{level}", "select": "*"})
    if not rows:
        raise HTTPException(status_code=404, detail="Resumo não encontrado.")
    return rows[0]


@router.get("/lessons/{lesson_id}/mindmap", summary="Mapa mental guardado de uma aula")
async def get_mindmap(lesson_id: str, caller: Caller = Depends(rate_limited)):
    rows = await db.rest(caller, "GET", "mind_maps", params={"lesson_id": f"eq.{lesson_id}", "select": "*", "order": "updated_at.desc", "limit": 1})
    if not rows:
        raise HTTPException(status_code=404, detail="Mapa mental não encontrado.")
    return rows[0]


@router.post("/assessments/{assessment_id}/answers", summary="Submeter e corrigir respostas")
async def submit_answers(assessment_id: str, req: AnswersRequest, caller: Caller = Depends(rate_limited)):
    qs = await db.rest(caller, "GET", "questions", params={"assessment_id": f"eq.{assessment_id}", "select": "*"})
    by_id = {q["id"]: q for q in qs or []}
    results, rows = [], []
    for a in req.answers:
        q = by_id.get(a.question_id)
        if not q:
            raise HTTPException(status_code=404, detail=f"Pergunta {a.question_id} não encontrada.")
        ok = None
        if q.get("correct_answer") is not None:
            ok = a.answer.strip().lower() == str(q["correct_answer"]).strip().lower()
        results.append({"question_id": q["id"], "correct": ok, "correct_answer": q.get("correct_answer"), "explanation": q.get("explanation")})
        rows.append({"question_id": q["id"], "assessment_id": assessment_id, "answer_text": a.answer, "is_correct": ok})
    await db.rest(caller, "POST", "answers", json=rows)
    return {"results": results, "correct": sum(1 for r in results if r["correct"]), "total": len(results)}


@router.get("/profiles/{profile_id}/progress", summary="Progresso de um perfil")
async def progress(profile_id: str, caller: Caller = Depends(rate_limited)):
    mastery = await db.rest(caller, "GET", "mastery_records", params={"profile_id": f"eq.{profile_id}", "select": "state"})
    sessions = await db.rest(caller, "GET", "study_sessions", params={"profile_id": f"eq.{profile_id}", "select": "minutes,started_at"})
    due = await db.rest(caller, "GET", "review_schedule", params={"profile_id": f"eq.{profile_id}", "due_at": "lte.now()", "select": "id"})
    states = [0, 0, 0, 0, 0]
    for m in mastery or []:
        states[max(0, min(4, int(m["state"])))] += 1
    return {"concept_states": states, "study_minutes": round(sum(float(s["minutes"]) for s in sessions or []), 1), "reviews_due": len(due or [])}


@router.post("/sync/results", summary="Sincronizar resultados feitos offline")
async def sync_results(req: SyncRequest, caller: Caller = Depends(rate_limited)):
    rows = [{"profile_id": req.profile_id, "kind": i.get("kind", "result"), "payload": i.get("payload", {}), "client_at": i.get("at")} for i in req.items]
    await db.rest(caller, "POST", "sync_events", json=rows)
    audit("sync.results", n=len(rows))
    return {"synced": len(rows)}
