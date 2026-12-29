import hmac
import os
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

from . import assistant, auth, berget
from .assistant import Domain
from .config import allowed_origins
from .peakpilot import live, scenario, smhi

app = FastAPI(title="Smart Åre", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(allowed_origins()),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(auth.router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    if request.url.path.startswith("/api/auth/"):
        return JSONResponse(
            status_code=422,
            content={"detail": "Invalid login details. Check username and password requirements."},
            headers={"Cache-Control": "no-store"},
        )
    return JSONResponse(status_code=422, content={"detail": "Invalid request"})


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    domain: Domain | None = None
    language: Literal["en", "sv"] = "en"

    @field_validator("message")
    @classmethod
    def nonempty(cls, v):
        if not v.strip():
            raise ValueError("Message cannot be blank")
        return v.strip()


class ChatResponse(BaseModel):
    mode: Literal["demo", "berget"]
    domain: Domain
    answer: str


@app.get("/health")
def health():
    return {
        "status": "ok",
        "mode": "berget" if berget.enabled() else "demo",
        "inference_configured": berget.configured() if berget.enabled() else False,
    }


@app.get("/api/config")
def config():
    return scenario.config()


@app.get("/api/scenario")
def get_scenario(request: Request):
    try:
        return scenario.scenario_from_query(dict(request.query_params))
    except ValueError as error:
        raise HTTPException(400, str(error)) from None


@app.get("/api/week")
def week():
    return scenario.week()


@app.get("/api/live")
def get_live(refresh: bool = False):
    """Latest lift status from SkiStar's public pages, fetched at most every 10 minutes."""
    try:
        return live.live_state(refresh)
    except OSError:
        raise HTTPException(502, "Could not read SkiStar's pages") from None


@app.get("/api/forecast")
def forecast():
    """Wind forecast from SMHI, fetched at most once an hour."""
    try:
        return smhi.forecast()
    except OSError:
        raise HTTPException(502, "Could not read SMHI's forecast") from None


@app.post("/api/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, request: Request, user: auth.User):
    auth.enforce_origin(request)
    domain = body.domain or assistant.route(body.message)
    if not berget.enabled():
        return ChatResponse(mode="demo", domain=domain, answer=assistant.tip(domain, body.language))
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
