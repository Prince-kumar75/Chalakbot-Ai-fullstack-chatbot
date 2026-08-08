import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

# Load .env file before importing database/services
load_dotenv()

from app.database.database import db
from app.routes.auth import router as auth_router
from app.routes.chat import router as chat_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Connect database at startup
    await db.connect()
    yield
    # Cleanup at shutdown if needed (e.g. close connection pools)
    if db.sqlite_conn:
        db.sqlite_conn.close()

app = FastAPI(
    title="AI Chatbot Backend API",
    description="Backend API for the Full-Stack AI Chatbot Web Application",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS to allow access from local frontend
# By default Vite dev server runs on http://localhost:5173
# Create-React-App runs on http://localhost:3000
origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routes
app.include_router(auth_router)
app.include_router(chat_router)

@app.get("/health")
async def health_check():
    return {
        "status": "healthy",
        "database": db.db_type,
        "ai_ready": bool(os.getenv("GEMINI_API_KEY"))
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
