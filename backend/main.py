import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from . import berget, auth, peakpilot_api
from peakpilot import scenario as engine
from .planner import Scenario, plan
from .agents import Domain, route, demo
import hmac

@asynccontextmanager
async def lifespan(app):
    auth.seed_demo_accounts()
    yield

app = FastAPI(title="Smart Åre Mobility & Crowd", version="1.0.0", lifespan=lifespan)
origins = [x.strip() for x in os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:4173").split(",") if x.strip() and x.strip() != "*"]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type"])
app.include_router(auth.router)
app.include_router(peakpilot_api.router)

@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    if request.url.path.startswith("/api/auth/"):
        return JSONResponse(status_code=422, content={"detail":"Invalid login details. Check username and password requirements."}, headers={"Cache-Control":"no-store"})
    return JSONResponse(status_code=422, content={"detail":"Invalid request"})

class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    domain: Domain | None = None
    language: Literal["en","sv"] = "en"
    @field_validator("message")
    @classmethod
    def nonempty(cls, v):
        if not v.strip():
            raise ValueError("Message cannot be blank")
        return v.strip()

class ChatResponse(BaseModel):
    mode: Literal["demo","berget"]
    domain: Domain
    answer: str

@app.get("/health")
def health():
    return {"status":"ok","mode":"berget" if berget.enabled() else "demo","inference_configured":berget.configured() if berget.enabled() else False}

@app.get("/api/demo-data", dependencies=[Depends(auth.require_user)])
def dataset():
    return json.loads((Path(__file__).resolve().parents[1] / "data/demo.json").read_text())

@app.post("/api/mobility-crowd/plan")
def calculate(body: Scenario, request: Request, user: auth.User):
    auth.enforce_origin(request)
    try:
        return plan(body)
    except OSError:
        raise HTTPException(502, "Lift status unavailable") from None

@app.get("/api/mobility-crowd/lift-effect")
def lift_effect(user: auth.User):
    """How the latest Skistar lift status scales each zone's visitor flow."""
    try:
        return engine.today_lift_effect()
    except OSError:
        raise HTTPException(502, "Lift status unavailable") from None

@app.post("/api/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, request: Request, user: auth.User):
    auth.enforce_origin(request)
    domain = body.domain or route(body.message)
    if not berget.enabled():
        return ChatResponse(mode="demo", domain=domain, answer=demo(domain, body.language))
    # Live inference is not public by default; use a trusted reverse proxy to authenticate
    # callers and inject this server-only header, stripping any client-supplied value.
    token = os.environ.get("INTERNAL_GATEWAY_TOKEN", "")
    supplied = request.headers.get("x-internal-gateway-token", "")
    if not token or not hmac.compare_digest(token.encode(), supplied.encode()):
        raise HTTPException(403, "Live inference requires a protected gateway")
    if not berget.configured():
        raise HTTPException(503, "Live inference is not configured")
    try:
        answer = await berget.infer(body.message, domain, body.language)
    except Exception:
        # Never leak provider response bodies, prompts, keys, or upstream headers.
        raise HTTPException(502, "Inference unavailable") from None
    return ChatResponse(mode="berget", domain=domain, answer=answer)
