from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from app.config import get_settings
from app.database import init_db
from app.routers import auth, calls, team
from app.ws.call_signaling import router as ws_call_router

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="MeetMind API", version="0.1.0", lifespan=lifespan)

_origins = settings.cors_origin_list
_use_creds = _origins != ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins,
    allow_credentials=_use_creds,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(team.router)
app.include_router(calls.router)
app.include_router(ws_call_router)


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    """Browsers request this when opening the API URL; avoids noisy 404s in logs."""
    return Response(status_code=204)


@app.get("/health")
def health():
    return {"status": "ok"}
