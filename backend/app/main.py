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
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="MeetMind API",
    version="0.1.0",
    lifespan=lifespan
)

# CORS
origins = settings.cors_origin_list
use_credentials = origins != ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=use_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
)

# REST Routers
app.include_router(auth.router)
app.include_router(team.router)
app.include_router(calls.router)

# WebSocket Router ✅
app.include_router(ws_call_router)


# Optional: avoid favicon 404 spam
@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return Response(status_code=204)


# Health check
@app.get("/health")
def health():
    return {"status": "ok"}