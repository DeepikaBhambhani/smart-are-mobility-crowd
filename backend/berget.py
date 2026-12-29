"""Calls Berget AI when AI_MODE=berget. Keys come from the environment."""

import os
from urllib.parse import urlparse

import httpx

from .assistant import Domain


def settings():
    return (
        os.getenv("BERGET_API_BASE_URL", "").rstrip("/"),
        os.getenv("BERGET_API_KEY", ""),
        os.getenv("BERGET_MODEL", ""),
    )


def enabled():
    return os.getenv("AI_MODE", "demo").lower() == "berget"


def configured():
    base, key, model = settings()
    u = urlparse(base)
    return bool(u.scheme == "https" and u.hostname and not u.username and not u.password and key and model)


async def infer(message: str, domain: Domain, language: str) -> str:
    if not configured():
        raise ValueError("Incomplete inference configuration")
    base, key, model = settings()
    system = (
        "You are an independent Smart Åre hackathon prototype assistant. "
        f"Domain: {domain}. Answer in {'Swedish' if language == 'sv' else 'English'}. "
        "No live tools, schedules, sensors, verified crowd capacity limits, bookings or forecasts are "
        "available. Do not provide operational crowd safety instructions; refer users to authorised "
        "planners and official operators. "
        "Never invent current data, sources, eligibility or official decisions. "
        "Clearly label assumptions and suggest verification with appropriate official sources. "
        "Provide general guidance only; avoid legal, medical or financial determinations. "
        "Do not ask for sensitive or personal information."
    )
    async with httpx.AsyncClient(timeout=25.0, follow_redirects=False) as client:
        response = await client.post(
            base + "/chat/completions",
            headers={"Authorization": f"Bearer {key}"},
            json={
                "model": model,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": message}],
                "max_tokens": 500,
            },
        )
        response.raise_for_status()
        answer = response.json()["choices"][0]["message"]["content"]
        if not isinstance(answer, str) or not answer.strip():
            raise ValueError("Invalid inference response")
        return answer.strip()
