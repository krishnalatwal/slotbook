"""Server-side verification of Supabase Auth JWTs.

Business owners sign in through Supabase Auth (email + password) on the
frontend. The frontend sends the Supabase access token as a Bearer token;
this module verifies it against Supabase's JWKS endpoint before any owner
route trusts the caller.

Configuration (environment only, never hardcoded):
    SUPABASE_URL=https://<project-ref>.supabase.co

The JWKS document is fetched once and cached for 10 minutes. If
SUPABASE_URL is not set, owner routes answer 503 — auth cannot be verified
without it, and failing open is not an option.
"""
import json
import os
import time
import urllib.request

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
_JWKS_CACHE = {"keys": None, "fetched_at": 0.0}
_JWKS_TTL_SECONDS = 600

_bearer = HTTPBearer(auto_error=False)


def _fetch_jwks():
    now = time.time()
    if _JWKS_CACHE["keys"] is not None and now - _JWKS_CACHE["fetched_at"] < _JWKS_TTL_SECONDS:
        return _JWKS_CACHE["keys"]
    url = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
    req = urllib.request.Request(url, headers={"User-Agent": "slotbook-api"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            jwks = json.load(resp)
    except Exception as e:
        raise HTTPException(status_code=503, detail=f"Could not reach Supabase JWKS: {e}")
    _JWKS_CACHE["keys"] = jwks
    _JWKS_CACHE["fetched_at"] = now
    return jwks


def verify_supabase_token(token: str) -> dict:
    """Verify a Supabase access token, return its claims (``sub`` is the user id)."""
    if not SUPABASE_URL:
        raise HTTPException(
            status_code=503,
            detail="SUPABASE_URL is not configured on the server",
        )
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Malformed token")
    kid = header.get("kid")
    jwks = _fetch_jwks()
    key = next((k for k in jwks.get("keys", []) if k.get("kid") == kid), None)
    if key is None:
        raise HTTPException(status_code=401, detail="Unknown signing key")
    try:
        public_key = jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key))
        claims = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            audience="authenticated",
            issuer=f"{SUPABASE_URL}/auth/v1",
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired — please sign in again")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    return claims


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
) -> str:
    """FastAPI dependency: the Supabase user id of the caller, or 401."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Missing bearer token")
    claims = verify_supabase_token(credentials.credentials)
    user_id = claims.get("sub")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token has no user id")
    return user_id
