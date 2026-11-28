"""Service-to-service authentication. The AI service is never exposed publicly: only the Spring backend,
which holds AI_SERVICE_TOKEN, can call it. The service refuses to start without a strong token."""
import hmac
import os

from fastapi import Header, HTTPException, status

MIN_TOKEN_LENGTH = 32


def load_token() -> str:
    token = os.environ.get("AI_SERVICE_TOKEN", "")
    if len(token) < MIN_TOKEN_LENGTH:
        raise RuntimeError(f"AI_SERVICE_TOKEN must be set to a random string of at least {MIN_TOKEN_LENGTH} characters.")
    return token


def require_service_token(x_internal_token: str | None = Header(default=None)) -> None:
    expected = os.environ.get("AI_SERVICE_TOKEN", "")
    if len(expected) < MIN_TOKEN_LENGTH:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Service is not configured.")
    if not x_internal_token or not hmac.compare_digest(x_internal_token.encode(), expected.encode()):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid service credentials.")
