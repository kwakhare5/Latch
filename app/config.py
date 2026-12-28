import os
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

AdapterMode = Literal["stub", "dineout"]
VALID_ADAPTER_MODES = ("stub", "dineout")


def _load_dotenv(env_path: Path = Path(".env")) -> None:
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


def _require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


@dataclass(frozen=True)
class Settings:
    database_url: str
    adapter_mode: AdapterMode = "stub"
    token_encryption_key: str = ""
    swiggy_redirect_uri: str = ""
    swiggy_mcp_url: str = "https://mcp.swiggy.com/dineout"
    swiggy_auth_base: str = "https://mcp.swiggy.com/auth"
    allowed_origins: tuple[str, ...] = (
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    )


def load_settings(*, load_env_file: bool = True) -> Settings:
    if load_env_file:
        _load_dotenv()

    raw_mode = os.environ.get("ADAPTER_MODE", "stub").strip().lower() or "stub"
    if raw_mode not in VALID_ADAPTER_MODES:
        raise RuntimeError(
            f"Invalid ADAPTER_MODE={raw_mode!r}; expected one of {VALID_ADAPTER_MODES}"
        )
    adapter_mode: AdapterMode = raw_mode  # type: ignore[assignment]

    database_url = _require_env("DATABASE_URL")
    if adapter_mode == "dineout":
        token_encryption_key = _require_env("TOKEN_ENCRYPTION_KEY")
        swiggy_redirect_uri = _require_env("SWIGGY_REDIRECT_URI")
    else:
        token_encryption_key = os.environ.get("TOKEN_ENCRYPTION_KEY", "").strip()
        swiggy_redirect_uri = os.environ.get("SWIGGY_REDIRECT_URI", "").strip()

    raw_origins = os.environ.get("ALLOWED_ORIGINS", "").strip()
    allowed_origins = (
        tuple(o.strip().rstrip("/") for o in raw_origins.split(",") if o.strip())
        if raw_origins
        else (
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:3001",
            "http://127.0.0.1:3001",
        )
    )

    return Settings(
        database_url=database_url,
        adapter_mode=adapter_mode,
        token_encryption_key=token_encryption_key,
        swiggy_redirect_uri=swiggy_redirect_uri,
        allowed_origins=allowed_origins,
    )
