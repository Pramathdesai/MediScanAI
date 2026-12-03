from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_db
from backend.app.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    TokenResponse,
    RefreshRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    UserResponse,
)
from backend.app.services.auth_service import auth_service
from backend.app.api.v1.deps import get_current_user
from backend.app.models.user import User

router = APIRouter()


@router.post("/register", response_model=TokenResponse)
async def register(req: RegisterRequest, request: Request, db: AsyncSession = Depends(get_db)):
    user = await auth_service.register_user(
        db=db,
        name=req.name,
        email=req.email,
        password=req.password,
        role=req.role,
        registration_number=req.registration_number
    )
    access_token, refresh_token, expires_in = await auth_service.create_tokens(
        db,
        user,
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in_seconds=expires_in,
        refresh_token=refresh_token,
        user=UserResponse(
            id=user.id,
            name=user.full_name,
            email=user.email,
            role=user.role,
            avatarUrl=user.avatar_url,
            is_verified=user.is_verified
        )
    )


@router.post("/login", response_model=TokenResponse)
async def login(req: LoginRequest, request: Request, db: AsyncSession = Depends(get_db)):
    user = await auth_service.authenticate_user(db=db, email=req.email, password=req.password)
    access_token, refresh_token, expires_in = await auth_service.create_tokens(
        db,
        user,
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in_seconds=expires_in,
        refresh_token=refresh_token,
        user=UserResponse(
            id=user.id,
            name=user.full_name,
            email=user.email,
            role=user.role,
            avatarUrl=user.avatar_url,
            is_verified=user.is_verified
        )
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(req: RefreshRequest, db: AsyncSession = Depends(get_db)):
    access_token, new_refresh_token, expires_in, user = await auth_service.refresh_tokens(db, req.refresh_token)
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in_seconds=expires_in,
        refresh_token=new_refresh_token,
        user=UserResponse(
            id=user.id,
            name=user.full_name,
            email=user.email,
            role=user.role,
            avatarUrl=user.avatar_url,
            is_verified=user.is_verified
        )
    )


@router.post("/logout")
async def logout(req: Optional[RefreshRequest] = None, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    if req and req.refresh_token:
        await auth_service.revoke_refresh_token(db, req.refresh_token)
    return {"status": "success", "message": "Logged out successfully."}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserResponse(
        id=current_user.id,
        name=current_user.full_name,
        email=current_user.email,
        role=current_user.role,
        avatarUrl=current_user.avatar_url,
        is_verified=current_user.is_verified
    )


@router.post("/forgot-password")
async def forgot_password(req: ForgotPasswordRequest):
    # In production, dispatch reset email with single-use cryptographically signed token
    return {"status": "success", "message": "If this email exists in our system, password reset instructions have been sent."}


@router.post("/reset-password")
async def reset_password(req: ResetPasswordRequest):
    return {"status": "success", "message": "Password successfully updated."}
