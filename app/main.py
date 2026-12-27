import asyncio
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import auth, booking, dineout, ledger, proof
from app.api.deps import DEMO_USER_ID, ensure_state, settings
from app.db import recover_pending_actions
from app.settler import run_settler_loop


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_state(app)
    recover_pending_actions(settings.database_url)
    settler_task: asyncio.Task[None] | None = None
    if settings.adapter_mode == "stub":
        settler_task = asyncio.create_task(
            run_settler_loop(
                settings.database_url,
                app.state.stub_adapter,
                app.state.settler_state,
            )
        )
    try:
        yield
    finally:
        if settler_task is not None:
            settler_task.cancel()
            try:
                await settler_task
            except asyncio.CancelledError:
                pass


app = FastAPI(title="Latch", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
ensure_state(app)


@app.get("/health")
def health() -> JSONResponse:
    with psycopg.connect(settings.database_url) as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 1")
            ok = cur.fetchone() == (1,)
    return JSONResponse({"ok": ok, "phase": "phase-3", "adapter_mode": settings.adapter_mode})


app.include_router(auth.router)
app.include_router(booking.router)
app.include_router(dineout.router)
app.include_router(ledger.router)
app.include_router(proof.router)

__all__ = ["DEMO_USER_ID", "app"]
