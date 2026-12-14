from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.schemas import (
    AuthError,
    LoginRequest,
    ProfileUpdate,
    RegisterRequest,
    SessionResponse,
    UserResponse,
)
from app.auth.service import AuthService, update_display_name
from app.database import get_session
from app.models import User

router = APIRouter(prefix="/auth", tags=["auth"])
admin_router = APIRouter(prefix="/admin", tags=["admin"])

Database = Annotated[AsyncSession, Depends(get_session)]
Bearer = Annotated[HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))]


def get_auth_service(request: Request) -> AuthService:
    return request.app.state.auth


Auth = Annotated[AuthService, Depends(get_auth_service)]


def unauthorized(detail: str = "Sign in to continue") -> HTTPException:
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def require_session_identity(auth: Auth, bearer: Bearer) -> tuple[int, UUID]:
    identity = auth.session_identity(bearer.credentials) if bearer else None
    if identity is None:
        raise unauthorized()
    return identity


SessionIdentity = Annotated[tuple[int, UUID], Depends(require_session_identity)]


async def require_user(auth: Auth, db: Database, identity: SessionIdentity) -> User:
    user = await auth.current_user(db, identity)
    if user is None:
        raise unauthorized()
    return user


CurrentUser = Annotated[User, Depends(require_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Administrator access required")
    return user


@router.post("/register", status_code=201, responses={409: {"model": AuthError}})
async def register(data: RegisterRequest, auth: Auth, db: Database) -> SessionResponse:
    session = await auth.register(db, data)
    if session is None:
        raise HTTPException(409, "This email address is unavailable")
    return session


@router.post("/login", responses={401: {"model": AuthError}})
async def login(data: LoginRequest, auth: Auth, db: Database) -> SessionResponse:
    session = await auth.login(db, data)
    if session is None:
        raise unauthorized("Email or password is incorrect")
    return session


@router.post("/logout", status_code=204, responses={401: {"model": AuthError}})
async def logout(auth: Auth, db: Database, identity: SessionIdentity) -> None:
    await auth.logout(db, identity)


@router.get("/me", response_model=UserResponse, responses={401: {"model": AuthError}})
async def current_user(user: CurrentUser) -> User:
    return user


@router.patch("/me", response_model=UserResponse, responses={401: {"model": AuthError}})
async def update_profile(data: ProfileUpdate, user: CurrentUser, db: Database) -> User:
    return await update_display_name(db, user, data.display_name)


@admin_router.get(
    "/access",
    response_model=UserResponse,
    responses={401: {"model": AuthError}, 403: {"model": AuthError}},
)
async def admin_access(user: Annotated[User, Depends(require_admin)]) -> User:
    return user
