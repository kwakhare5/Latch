import os
from dataclasses import dataclass
from pathlib import Path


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
    token_encryption_key: str
    swiggy_redirect_uri: str
    swiggy_mcp_url: str = "https://mcp.swiggy.com/dineout"
    swiggy_auth_base: str = "https://mcp.swiggy.com/auth"
    gemini_api_key: str = ""


def load_settings() -> Settings:
    _load_dotenv()
    return Settings(
        database_url=_require_env("DATABASE_URL"),
        token_encryption_key=_require_env("TOKEN_ENCRYPTION_KEY"),
        swiggy_redirect_uri=_require_env("SWIGGY_REDIRECT_URI"),
        gemini_api_key=os.environ.get("GEMINI_API_KEY", "").strip(),
    )
