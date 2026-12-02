"""Acesso ao Supabase (PostgREST e Auth) com o token do utilizador, para que as políticas RLS se apliquem."""
from typing import Any, Optional

import httpx
from fastapi import HTTPException

from ..core.config import get_settings
from ..core.security import Caller


def _require(caller: Optional[Caller] = None):
    s = get_settings()
    if not s.database_ready:
        raise HTTPException(status_code=503, detail="A base de dados (Supabase) não está configurada no servidor.")
    if caller is not None and caller.kind != "supabase":
        raise HTTPException(status_code=403, detail="Esta operação exige sessão iniciada com uma conta MENTOR IA (Supabase Auth).")
    return s


async def rest(caller: Caller, method: str, table: str, params: Optional[dict] = None, json: Any = None) -> Any:
    s = _require(caller)
    headers = {"apikey": s.supabase_anon_key, "Authorization": f"Bearer {caller.token}", "Content-Type": "application/json", "Prefer": "return=representation"}
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.request(method, f"{s.supabase_url}/rest/v1/{table}", params=params, json=json, headers=headers)
    if r.status_code >= 400:
        raise HTTPException(status_code=r.status_code if r.status_code < 500 else 502, detail=f"Erro na base de dados: {r.text[:200]}")
    return r.json() if r.content else None


async def signup(email: str, password: str, display_name: str) -> dict:
    s = _require()
    async with httpx.AsyncClient(timeout=30) as c:
        r = await c.post(f"{s.supabase_url}/auth/v1/signup", headers={"apikey": s.supabase_anon_key},
                         json={"email": email, "password": password, "data": {"display_name": display_name}})
    if r.status_code >= 400:
        raise HTTPException(status_code=400, detail="Não foi possível criar a conta: " + (r.json().get("msg") or r.json().get("error_description") or "erro"))
    return r.json()


async def upload(caller: Caller, path: str, data: bytes, mime: str) -> str:
    s = _require(caller)
    async with httpx.AsyncClient(timeout=120) as c:
        r = await c.post(f"{s.supabase_url}/storage/v1/object/{s.storage_bucket}/{path}", content=data,
                         headers={"apikey": s.supabase_anon_key, "Authorization": f"Bearer {caller.token}", "Content-Type": mime, "x-upsert": "false"})
    if r.status_code >= 400:
        raise HTTPException(status_code=502, detail="Não foi possível guardar o ficheiro no armazenamento.")
    return path
