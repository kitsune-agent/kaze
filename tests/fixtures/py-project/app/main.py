# FastAPI application entry
import os
from fastapi import FastAPI
from app.routes import users

app = FastAPI()
app.include_router(users.router)

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8000"))
