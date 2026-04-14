from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.auth import TokenResponse, UserLoginRequest, UserResponse, UserSignupRequest
from app.services.auth_service import login_user, signup_user

router = APIRouter()


@router.post("/signup", response_model=UserResponse)
def signup(payload: UserSignupRequest, db: Session = Depends(get_db_session)):
    user = signup_user(db, payload)
    return user


@router.post("/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db_session)):
    token, user = login_user(db, payload)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/token", response_model=TokenResponse)
def login_token(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db_session)):
    payload = UserLoginRequest(email=form_data.username, password=form_data.password)
    token, user = login_user(db, payload)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)):
    return current_user
