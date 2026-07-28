"""Symmetric encryption for at-rest secrets (user-supplied API keys)."""

import os

from cryptography.fernet import Fernet, InvalidToken

_ENCRYPTION_KEY = os.getenv("ENCRYPTION_KEY", "")


def _get_fernet() -> Fernet:
    if not _ENCRYPTION_KEY:
        raise RuntimeError("ENCRYPTION_KEY not configured")
    return Fernet(_ENCRYPTION_KEY.encode("ascii"))


def encrypt(plaintext: str) -> str:
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("ascii")


def decrypt(ciphertext: str) -> str:
    try:
        return _get_fernet().decrypt(ciphertext.encode("ascii")).decode("utf-8")
    except InvalidToken:
        raise RuntimeError("Failed to decrypt stored secret — ENCRYPTION_KEY may have changed")
