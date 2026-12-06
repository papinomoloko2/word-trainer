from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import models  # noqa: F401  (register SQLAlchemy models)
from app.config import FRONTEND_ORIGINS
from app.database import Base, engine
from app.routers import agent, answers, dictionary, progress, speech, words
from app.seed import seed_database
from app.seed_dictionary import seed_dictionary


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed_database()
    seed_dictionary()
    yield


app = FastAPI(
    title="Word Trainer API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(words.router, prefix="/api")
app.include_router(answers.router, prefix="/api")
app.include_router(progress.router, prefix="/api")
app.include_router(agent.router, prefix="/api")
app.include_router(dictionary.router, prefix="/api")
app.include_router(speech.router, prefix="/api")


@app.get("/api/health", tags=["health"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}
