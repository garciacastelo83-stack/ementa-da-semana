"""Camada de IA independente do fornecedor. Trocar de modelo = mudar AI_PROVIDER no .env."""
import json
import re
from typing import List, Optional

import httpx
from fastapi import HTTPException

from ...core.config import get_settings


class AIProvider:
    name = "none"
    model = ""

    @property
    def ready(self) -> bool:
        return False

    async def complete(self, system: str, messages: List[dict], json_mode: bool = False, max_tokens: int = 1800) -> str:
        raise HTTPException(status_code=503, detail="A inteligência artificial não está configurada no servidor (AI_PROVIDER).")

    async def speech(self, text: str) -> bytes:
        raise HTTPException(status_code=503, detail="A síntese de voz no servidor não está disponível com este fornecedor.")


class OpenAICompatible(AIProvider):
    """OpenAI ou qualquer serviço com API compatível (Groq, Together, Ollama, etc.)."""

    def __init__(self, s):
        self.name = "openai" if "api.openai.com" in s.openai_base_url else "openai_compatible"
        self.model, self.key, self.base = s.ai_model, s.openai_api_key, s.openai_base_url.rstrip("/")
        self.tts_model, self.tts_voice = s.tts_model, s.tts_voice

    @property
    def ready(self) -> bool:
        return bool(self.key) or "localhost" in self.base

    async def complete(self, system, messages, json_mode=False, max_tokens=1800):
        if not self.ready:
            return await super().complete(system, messages)
        body = {"model": self.model, "messages": [{"role": "system", "content": system}] + messages, "max_tokens": max_tokens, "temperature": 0.3}
        if json_mode:
            body["response_format"] = {"type": "json_object"}
        async with httpx.AsyncClient(timeout=120) as c:
            r = await c.post(self.base + "/chat/completions", json=body, headers={"Authorization": f"Bearer {self.key}"})
        if r.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"O fornecedor de IA respondeu com erro {r.status_code}.")
        return r.json()["choices"][0]["message"]["content"] or ""

    async def speech(self, text):
        if not self.ready or self.name != "openai":
            return await super().speech(text)
        async with httpx.AsyncClient(timeout=180) as c:
            r = await c.post(self.base + "/audio/speech", headers={"Authorization": f"Bearer {self.key}"},
                             json={"model": self.tts_model, "voice": self.tts_voice, "input": text[:4000], "response_format": "mp3",
                                   "instructions": "Fala em português europeu (de Portugal), com tom calmo e didáctico de professor."})
        if r.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"A síntese de voz respondeu com erro {r.status_code}.")
        return r.content


class Anthropic(AIProvider):
    name = "anthropic"

    def __init__(self, s):
        self.key, self.model = s.anthropic_api_key, s.anthropic_model

    @property
    def ready(self) -> bool:
        return bool(self.key)

    async def complete(self, system, messages, json_mode=False, max_tokens=1800):
        if not self.ready:
            return await super().complete(system, messages)
        sys = system + ("\nResponde APENAS com um objecto JSON válido, sem texto adicional." if json_mode else "")
        async with httpx.AsyncClient(timeout=120) as c:
            r = await c.post("https://api.anthropic.com/v1/messages",
                             headers={"x-api-key": self.key, "anthropic-version": "2023-06-01"},
                             json={"model": self.model, "system": sys, "messages": messages, "max_tokens": max_tokens, "temperature": 0.3})
        if r.status_code >= 400:
            raise HTTPException(status_code=502, detail=f"O fornecedor de IA respondeu com erro {r.status_code}.")
        return "".join(b.get("text", "") for b in r.json().get("content", []))


_override: Optional[AIProvider] = None


def set_provider(p: Optional[AIProvider]) -> None:
    """Permite substituir o fornecedor (testes ou combinações de modelos)."""
    global _override
    _override = p


def get_ai() -> AIProvider:
    if _override is not None:
        return _override
    s = get_settings()
    if s.ai_provider in ("openai", "openai_compatible"):
        return OpenAICompatible(s)
    if s.ai_provider == "anthropic":
        return Anthropic(s)
    return AIProvider()


def parse_json(text: str) -> dict:
    """Extrai JSON da resposta do modelo, tolerando blocos de código."""
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", t, re.S)
        if m:
            try:
                return json.loads(m.group(0))
            except json.JSONDecodeError:
                pass
    raise HTTPException(status_code=502, detail="A resposta da IA não veio no formato esperado. Tente de novo.")
