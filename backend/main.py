from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import settings
from backend.database import engine, Base
from backend.api import graphs, execution
from backend.api.auth import router as auth_router
from backend.api.builder import router as builder_router
from backend.api.ws_execution import router as ws_router
from backend.api.orchestrator import router as orchestrator_router
from backend.api.ws_orchestrator import router as ws_orchestrator_router
from backend.api.agents import router as agents_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Agent Builder", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api")
app.include_router(graphs.router, prefix="/api")
app.include_router(execution.router, prefix="/api")
app.include_router(builder_router, prefix="/api")
app.include_router(orchestrator_router, prefix="/api")
app.include_router(agents_router, prefix="/api")
app.include_router(ws_router)
app.include_router(ws_orchestrator_router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
