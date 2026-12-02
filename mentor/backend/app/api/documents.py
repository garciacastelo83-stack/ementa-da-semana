"""Carregamento e processamento de documentos."""
import ipaddress
import socket
import uuid
from urllib.parse import urlparse

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from ..core.config import get_settings
from ..core.logging import audit
from ..core.security import Caller, rate_limited
from ..database import supabase as db
from ..schemas.models import FetchUrlRequest
from ..services.documents.extract import blocks_to_text, detect_type, extract

router = APIRouter(tags=["Documentos"])

MIME = {"pdf": "application/pdf", "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation", "txt": "text/plain"}


@router.post("/documents/upload", summary="Carregar e extrair um documento (PDF, Word, PowerPoint, texto)")
async def upload(file: UploadFile = File(...), caller: Caller = Depends(rate_limited)):
    s = get_settings()
    limit = s.max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail=f"Ficheiro demasiado grande. O limite é {s.max_upload_mb} MB.")
    if not data:
        raise HTTPException(status_code=422, detail="O ficheiro está vazio.")
    kind = detect_type(file.filename or "", data[:8])
    blocks = extract(data, kind)
    stored = None
    if caller.kind == "supabase" and s.database_ready:
        stored = await db.upload(caller, f"{caller.user_id}/{uuid.uuid4()}.{kind}", data, MIME[kind])
    audit("documents.upload", caller=caller.kind, kind=kind, bytes=len(data), blocks=len(blocks))
    return {"id": str(uuid.uuid4()), "type": kind, "name": file.filename, "blocks": blocks, "text": blocks_to_text(blocks, 4000), "storage_path": stored}


@router.get("/documents/{doc_id}", summary="Obter metadados de um documento guardado")
async def get_document(doc_id: str, caller: Caller = Depends(rate_limited)):
    rows = await db.rest(caller, "GET", "documents", params={"id": f"eq.{doc_id}", "select": "*"})
    if not rows:
        raise HTTPException(status_code=404, detail="Documento não encontrado.")
    return rows[0]


def _public_host(host: str) -> bool:
    """Protecção SSRF: recusa endereços internos."""
    try:
        for info in socket.getaddrinfo(host, None):
            ip = ipaddress.ip_address(info[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                return False
        return True
    except (socket.gaierror, ValueError):
        return False


@router.post("/documents/fetch-url", summary="Obter o conteúdo HTML de um link")
async def fetch_url(req: FetchUrlRequest, caller: Caller = Depends(rate_limited)):
    host = urlparse(req.url).hostname or ""
    if not _public_host(host):
        raise HTTPException(status_code=400, detail="Endereço não permitido.")
    async with httpx.AsyncClient(timeout=20, follow_redirects=True, headers={"User-Agent": "MentorIA/1.0"}) as c:
        r = await c.get(req.url)
    if r.status_code >= 400:
        raise HTTPException(status_code=502, detail=f"A página respondeu com o erro {r.status_code}.")
    if "html" not in r.headers.get("content-type", "") and "text" not in r.headers.get("content-type", ""):
        raise HTTPException(status_code=415, detail="O link não aponta para uma página de texto.")
    audit("documents.fetch_url", caller=caller.kind, host=host)
    return {"url": str(r.url), "html": r.text[:3_000_000]}
