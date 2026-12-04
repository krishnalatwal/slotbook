"""SlotBook API — FastAPI backend for clinic/salon bookings.

Run locally:
    pip install -r requirements.txt
    cp .env.example .env   # fill in SUPABASE_URL + DATABASE_URL
    uvicorn main:app --reload

Deploy: see render.yaml (Render free tier) and README.md.
"""
import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from database import Base, engine  # noqa: E402
import models  # noqa: E402,F401  (registers the tables on Base)
import routes_owner  # noqa: E402
import routes_public  # noqa: E402

app = FastAPI(title="SlotBook API")

# Public booking pages call this API from the browser. For v1 any origin is
# allowed; tighten allow_origins to the frontend's Vercel domain once live.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)

app.include_router(routes_public.router, prefix="/api")
app.include_router(routes_owner.router, prefix="/api/owner")


@app.on_event("startup")
def create_tables():
    # Creates the tables if they do not exist yet. Migrations are out of
    # scope for v1; if the models change, recreate the tables.
    Base.metadata.create_all(bind=engine)


@app.get("/")
def home():
    return {"message": "SlotBook API running"}


@app.get("/health")
def health():
    return {"status": "ok"}
