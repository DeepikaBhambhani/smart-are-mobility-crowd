"""Reads public web pages and open data."""

from __future__ import annotations

import ssl
from urllib.request import Request, urlopen

import certifi


def get(url: str, user_agent: str, timeout: float) -> str:
    """The page at `url` as text. Raises OSError when it cannot be read."""
    request = Request(url, headers={"User-Agent": user_agent, "Accept-Language": "sv"})
    # Python on Windows does not always find the system certificates.
    context = ssl.create_default_context(cafile=certifi.where())
    with urlopen(request, timeout=timeout, context=context) as response:
        return response.read().decode("utf-8", "replace")
