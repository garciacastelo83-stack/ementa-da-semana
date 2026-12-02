"""Endpoints de inteligência artificial usados pela aplicação (sem estado: a aula vive no telemóvel)."""
import re

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from ..core.logging import Timer, audit
from ..core.security import Caller, rate_limited
from ..schemas.models import AnalyseRequest, AssessmentRequest, MasteryRequest, MediaRequest, ResearchRequest, TutorRequest
from ..services.ai import prompts as P
from ..services.ai.base import get_ai, parse_json
from ..services.research import sources

router = APIRouter(tags=["Inteligência artificial"])


def _lesson_material(lesson) -> str:
    parts = [f"AULA: {lesson.title}" + (f" — {lesson.subject}" if lesson.subject else "")]
    if lesson.keywords:
        parts.append("PALAVRAS-CHAVE: " + ", ".join(lesson.keywords))
    if lesson.definitions:
        parts.append("DEFINIÇÕES DO DOCUMENTO:\n" + "\n".join(f"- {d.term}: {d.def_} [{d.ref or 's/ ref.'}]" for d in lesson.definitions))
    if lesson.passages:
        parts.append("EXCERTOS DO DOCUMENTO:\n" + "\n".join(f"[{p.ref or 's/ ref.'}] {p.text}" for p in lesson.passages))
    return "\n\n".join(parts)


@router.post("/tutor/chat", summary="Professor particular IA")
async def tutor_chat(req: TutorRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    level = req.lesson.education_level or req.profile_level
    system = P.TUTOR + P.level_note(level) + "\n\nMATERIAL DO ESTUDANTE:\n" + _lesson_material(req.lesson)
    with Timer() as t:
        raw = await ai.complete(system, [m.model_dump() for m in req.messages], json_mode=True, max_tokens=1500)
    data = parse_json(raw)
    valid_refs = {p.ref for p in req.lesson.passages if p.ref} | {d.ref for d in req.lesson.definitions if d.ref}
    refs = [r for r in data.get("sources", []) if isinstance(r, str) and r in valid_refs]  # só referências reais
    audit("tutor.chat", caller=caller.kind, ms=t.ms, provider=ai.name)
    return {"reply": str(data.get("reply", "")).strip(), "sources": refs, "used_external_knowledge": bool(data.get("used_external_knowledge")), "model": ai.model}


@router.post("/mastery/evaluate", summary="Avaliação de explicações (Modo Mestre)")
async def mastery_evaluate(req: MasteryRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    user = (f"CONCEITO OU TEMA: {req.concept}\nPALAVRAS-CHAVE ESPERADAS: {', '.join(req.expected_keywords) or '—'}\n\n"
            f"MATERIAL DE REFERÊNCIA:\n{req.reference_text or '(não fornecido)'}\n\nEXPLICAÇÃO DO ESTUDANTE:\n{req.explanation}")
    raw = await ai.complete(P.MASTERY + P.level_note(req.education_level or req.profile_level), [{"role": "user", "content": user}], json_mode=True, max_tokens=1400)
    d = parse_json(raw)
    score = max(0.0, min(1.0, float(d.get("score", 0) or 0)))
    crit = {k: max(0.0, min(1.0, float(v))) for k, v in (d.get("criteria") or {}).items() if isinstance(v, (int, float))}
    lst = lambda k: [str(x) for x in (d.get(k) or []) if str(x).strip()][:12]
    audit("mastery.evaluate", caller=caller.kind, score=score)
    return {"score": score, "verdict": str(d.get("verdict", "")), "mastery_demonstrated": bool(d.get("mastery_demonstrated")) and score >= 0.7,
            "criteria": crit, "correct": lst("correct"), "incomplete": lst("incomplete"), "misconceptions": lst("misconceptions"),
            "missing_keywords": lst("missing_keywords"), "to_review": lst("to_review"), "feedback": str(d.get("feedback", ""))}


@router.post("/assessments", summary="Gerar avaliação (exercícios práticos, estudos de caso, perguntas abertas)")
async def create_assessment(req: AssessmentRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    user = f"TÍTULO: {req.title}\nNÚMERO DE PERGUNTAS: {req.count}\nTIPOS: {', '.join(req.types)}\nNÍVEIS: {req.levels}\n\nMATERIAL:\n{req.text}"
    d = parse_json(await ai.complete(P.ASSESS + P.level_note(req.education_level or req.profile_level), [{"role": "user", "content": user}], json_mode=True, max_tokens=3000))
    qs = []
    for i, q in enumerate(d.get("questions") or []):
        if not isinstance(q, dict) or not q.get("prompt"):
            continue
        opts = [str(o) for o in (q.get("options") or [])]
        ans = q.get("answer")
        if opts and ans not in opts:  # pergunta de escolha múltipla incoerente: descarta
            continue
        qs.append({"id": f"q{i + 1}", "type": q.get("type", "open"), "level": int(q.get("level", 2)) if str(q.get("level", "2")).isdigit() else 2,
                   "prompt": str(q["prompt"]), "stem": q.get("stem") or "", "options": opts or None, "answer": ans if opts else None,
                   "model_answer": q.get("model_answer") or "", "explanation": q.get("explanation") or "", "expected_keywords": q.get("expected_keywords") or [], "ref": q.get("ref")})
    audit("assessment.create", caller=caller.kind, n=len(qs))
    return {"questions": qs[: req.count]}


@router.post("/lessons/analyse", summary="Análise, resumo ou explicação de conceito com IA")
async def lessons_analyse(req: AnalyseRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    lvl = P.level_note(req.education_level or req.profile_level)
    if req.task == "concept":
        if not req.term:
            raise HTTPException(status_code=422, detail="Falta o termo.")
        user = f"AULA: {req.title}\nCONCEITO: {req.term}\nDEFINIÇÃO NO DOCUMENTO: {req.definition or '(o documento não define o termo)'}\nCONTEXTO NO DOCUMENTO: {req.context or '—'}"
        d = parse_json(await ai.complete(P.CONCEPT + lvl, [{"role": "user", "content": user}], json_mode=True, max_tokens=700))
        syn = d.get("synonyms") or []
        return {"simple": str(d.get("simple", "")), "synonyms": [str(s) for s in syn][:8] if isinstance(syn, list) else [], "example": str(d.get("example", "")),
                "application": str(d.get("application", "")), "external": bool(d.get("external", True))}
    if not req.text:
        raise HTTPException(status_code=422, detail="Falta o texto da aula.")
    user = f"NÍVEL DE RESUMO: {req.level}\nTÍTULO: {req.title}\n\nMATERIAL:\n{req.text}"
    d = parse_json(await ai.complete(P.SUMMARY + lvl, [{"role": "user", "content": user}], json_mode=True, max_tokens=2600))
    audit("lessons.analyse", caller=caller.kind, task=req.task, level=req.level)
    return {"text": str(d.get("text", "")).strip(), "model": ai.model}


@router.post("/research", summary="Pesquisa em fontes credíveis com referências")
async def research(req: ResearchRequest, caller: Caller = Depends(rate_limited)):
    q = re.sub(r"^(explica|explique|o que (é|são)|quais são|como)\s+", "", req.query.strip(), flags=re.I).rstrip("?.!")
    found = []
    try:
        found += await sources.wikipedia(q, "pt", 3)
    except Exception:
        pass
    try:
        found += await sources.openalex(q, 3)
    except Exception:
        pass
    if not found:
        raise HTTPException(status_code=404, detail="Não foram encontradas fontes para esta pesquisa.")
    ai = get_ai()
    numbered = "\n\n".join(f"FONTE {i + 1} — {s['title']} ({s['publisher']}, {s['kind']}):\n{s['text']}" for i, s in enumerate(found))
    d = parse_json(await ai.complete(P.RESEARCH + P.level_note(req.education_level or req.profile_level),
                                     [{"role": "user", "content": f"PERGUNTA: {req.query}\n\n{numbered}"}], json_mode=True, max_tokens=2600))
    sections = []
    for s in d.get("sections") or []:
        paras = []
        for p in s.get("paragraphs") or []:
            try:
                n = int(p.get("source"))
            except (TypeError, ValueError):
                n = 0
            if 1 <= n <= len(found) and p.get("text"):  # descarta citações de fontes inexistentes
                paras.append({"text": str(p["text"]), "kind": "interpretation" if p.get("kind") == "interpretation" else "fact", "source": n})
        if paras:
            sections.append({"title": str(s.get("title", "")), "paragraphs": paras})
    audit("research", caller=caller.kind, sources=len(found))
    return {"sections": sections, "limitations": d.get("limitations", ""), "sources": [{"n": i + 1, "title": s["title"], "url": s["url"], "publisher": s["publisher"], "kind": s["kind"]} for i, s in enumerate(found)]}


@router.post("/lessons/{lesson_id}/audio", summary="Gerar aula áudio (MP3) no servidor")
async def lesson_audio(lesson_id: str, req: MediaRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    audio = await ai.speech(f"Aula: {req.title}. " + req.text)
    audit("lessons.audio", caller=caller.kind, lesson=lesson_id, bytes=len(audio))
    return Response(content=audio, media_type="audio/mpeg", headers={"Content-Disposition": f'attachment; filename="aula-{lesson_id}.mp3"'})


@router.post("/lessons/{lesson_id}/video", summary="Gerar guião de videoaula (diapositivos, narração, legendas)")
async def lesson_video(lesson_id: str, req: MediaRequest, caller: Caller = Depends(rate_limited)):
    ai = get_ai()
    dur = "3 a 5 minutos" if req.mode == "short" else "10 a 20 minutos"
    d = parse_json(await ai.complete(P.VIDEO + P.level_note(req.education_level), [{"role": "user", "content": f"DURAÇÃO: {dur}\nTÍTULO: {req.title}\n\nMATERIAL:\n{req.text}"}], json_mode=True, max_tokens=3500))
    audit("lessons.video", caller=caller.kind, lesson=lesson_id)
    return {"lesson_id": lesson_id, "script": d, "render": {"status": "not_configured",
            "detail": "A renderização para ficheiro MP4 requer um serviço de geração audiovisual (por configurar). A app reproduz este guião como videoaula animada."}}
