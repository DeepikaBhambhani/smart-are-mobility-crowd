"""Settings shared by more than one part of the backend."""

import os

LOCAL_ORIGINS = "http://localhost:5173,http://localhost:4173,http://localhost:8080"


def allowed_origins() -> set[str]:
    """Web addresses that may call the API. A wildcard is never accepted."""
    origins = (x.strip() for x in os.getenv("ALLOWED_ORIGINS", LOCAL_ORIGINS).split(","))
    return {x for x in origins if x and x != "*"}
