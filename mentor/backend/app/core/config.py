"""Configuração por variáveis de ambiente. Nenhuma credencial é escrita no código."""
import os
from dataclasses import dataclass, field


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


@dataclass
class Settings:
    family_access_code: str = field(default_factory=lambda: _env("FAMILY_ACCESS_CODE"))
    ai_provider: str = field(default_factory=lambda: _env("AI_PROVIDER", "none").lower())
    ai_model: str = field(default_factory=lambda: _env("AI_MODEL", "gpt-4o-mini"))
    openai_api_key: str = field(default_factory=lambda: _env("OPENAI_API_KEY"))
    openai_base_url: str = field(default_factory=lambda: _env("OPENAI_BASE_URL", "https://api.openai.com/v1"))
    anthropic_api_key: str = field(default_factory=lambda: _env("ANTHROPIC_API_KEY"))
    anthropic_model: str = field(default_factory=lambda: _env("ANTHROPIC_MODEL", "claude-sonnet-4-5"))
    tts_model: str = field(default_factory=lambda: _env("TTS_MODEL", "gpt-4o-mini-tts"))
    tts_voice: str = field(default_factory=lambda: _env("TTS_VOICE", "alloy"))
    supabase_url: str = field(default_factory=lambda: _env("SUPABASE_URL"))
    supabase_anon_key: str = field(default_factory=lambda: _env("SUPABASE_ANON_KEY"))
    supabase_service_key: str = field(default_factory=lambda: _env("SUPABASE_SERVICE_ROLE_KEY"))
    supabase_jwt_secret: str = field(default_factory=lambda: _env("SUPABASE_JWT_SECRET"))
    storage_bucket: str = field(default_factory=lambda: _env("SUPABASE_STORAGE_BUCKET", "mentor-files"))
    allowed_origins: list = field(default_factory=lambda: [o.strip() for o in _env("ALLOWED_ORIGINS", "https://appassets.androidplatform.net").split(",") if o.strip()])
    max_upload_mb: int = field(default_factory=lambda: int(_env("MAX_UPLOAD_MB", "40") or 40))
    rate_limit_per_minute: int = field(default_factory=lambda: int(_env("RATE_LIMIT_PER_MINUTE", "40") or 40))

    @property
    def database_ready(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)


_settings = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings


def reset_settings() -> None:
    """Usado nos testes para recarregar as variáveis de ambiente."""
    global _settings
    _settings = None
