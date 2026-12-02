"""Autenticação: código de acesso da família OU token JWT do Supabase Auth."""
import hmac
import time
from collections import defaultdict, deque
from dataclasses import dataclass
from typing import Optional

import jwt
from fastapi import Depends, Header, HTTPException, Request

from .config import get_settings


@dataclass
class Caller:
    kind: str                 # "family" | "supabase" | "open"
    user_id: Optional[str] = None
    token: Optional[str] = None


def get_caller(authorization: Optional[str] = Header(default=None)) -> Caller:
    s = get_settings()
    token = authorization[7:].strip() if authorization and authorization.lower().startswith("bearer ") else None
    if token and s.supabase_jwt_secret and token.count(".") == 2:
        try:
            claims = jwt.decode(token, s.supabase_jwt_secret, algorithms=["HS256"], audience="authenticated")
            return Caller(kind="supabase", user_id=claims.get("sub"), token=token)
        except jwt.PyJWTError:
            raise HTTPException(status_code=401, detail="Sessão inválida ou expirada. Inicie sessão novamente.")
    if s.family_access_code:
        if token and hmac.compare_digest(token.encode(), s.family_access_code.encode()):
            return Caller(kind="family", token=token)
        raise HTTPException(status_code=401, detail="Código de acesso inválido. Verifique-o em Perfil › Servidor e IA.")
    if s.supabase_jwt_secret:
        raise HTTPException(status_code=401, detail="Autenticação necessária.")
    # Sem qualquer autenticação configurada: apenas para desenvolvimento local
    return Caller(kind="open")


class RateLimiter:
    """Limite simples por cliente (janela deslizante de 60 s) para proteger os custos de IA."""

    def __init__(self):
        self.hits = defaultdict(deque)

    def check(self, key: str, limit: int) -> None:
        now = time.monotonic()
        q = self.hits[key]
        while q and now - q[0] > 60:
            q.popleft()
        if len(q) >= limit:
            raise HTTPException(status_code=429, detail="Demasiados pedidos. Aguarde um minuto e tente de novo.")
        q.append(now)


limiter = RateLimiter()


def rate_limited(request: Request, caller: Caller = Depends(get_caller)) -> Caller:
    key = caller.user_id or (request.client.host if request.client else "anon")
    limiter.check(key, get_settings().rate_limit_per_minute)
    return caller
