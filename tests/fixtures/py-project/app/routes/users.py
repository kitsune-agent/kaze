from fastapi import APIRouter
from app.models.user import User

router = APIRouter()

@router.get("/users")
def list_users():
    return []

@router.post("/users")
def create_user(user: User):
    return user
