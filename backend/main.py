import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import auth, deals
from app.config import CORS_ORIGINS
from app.db import Base, engine

logging.basicConfig(level=logging.INFO)

Base.metadata.create_all(engine)

app = FastAPI(title="Klip", docs_url=None, redoc_url=None)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
)
app.include_router(auth.router, prefix="/api/v1")
app.include_router(deals.router, prefix="/api/v1")


@app.get("/health")
def health():
    return {"status": "healthy"}
