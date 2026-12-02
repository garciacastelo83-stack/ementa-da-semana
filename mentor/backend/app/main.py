"""MENTOR IA — servidor (FastAPI). Documentação interactiva em /docs (Swagger) e /redoc."""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .api import ai_routes, data_routes, documents
from .core.config import get_settings
from .services.ai.base import get_ai

app = FastAPI(title="MENTOR IA — API", version="1.0.0",
              description="Aprende. Compreende. Domina. Servidor de IA, documentos e dados da aplicação MENTOR IA.")

app.add_middleware(CORSMiddleware, allow_origins=get_settings().allowed_origins, allow_credentials=False,
                   allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(x) for x in first.get("loc", [])[1:])
    return JSONResponse(status_code=422, content={"detail": f"Pedido inválido ({field}): {first.get('msg', '')}"})


@app.get("/health", tags=["Sistema"], summary="Estado do servidor")
async def health():
    ai = get_ai()
    s = get_settings()
    return {"status": "ok", "app": "MENTOR IA", "ai_provider": ai.name, "ai_ready": ai.ready, "model": ai.model or None, "database": s.database_ready}


app.include_router(ai_routes.router)
app.include_router(documents.router)
app.include_router(data_routes.router)
