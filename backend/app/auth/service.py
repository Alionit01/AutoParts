from datetime import UTC, datetime, timedelta
from secrets import token_urlsafe
from uuid import UUID, uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.auth.schemas import LoginRequest, RegisterRequest, SessionResponse, UserResponse
from app.config import Settings
from app.models import AuthSession, User

password_hasher = PasswordHasher(time_cost=2, memory_cost=32 * 1024, parallelism=1)
DEMO_CUSTOMER_EMAIL = "customer@autoparts-demo.example.com"
DEMO_ADMIN_EMAIL = "admin@autoparts-demo.example.com"

ISSUER = "autoparts-api"
AUDIENCE = "autoparts"
ALGORITHM = "HS256"


class AuthService:
    def __init__(self, settings: Settings):
        self.allow_demo = settings.environment == "development"
        if settings.jwt_secret is None and not self.allow_demo:
            raise ValueError("Set AUTOPARTS_JWT_SECRET to start the production API")
        self.key = (
            settings.jwt_secret.get_secret_value() if settings.jwt_secret else token_urlsafe(48)
        )
        self.lifetime = timedelta(minutes=settings.jwt_lifetime_minutes)
        self.dummy_hash = password_hasher.hash(token_urlsafe(32))

    async def register(self, db: AsyncSession, data: RegisterRequest) -> SessionResponse | None:
        email = data.email.lower()
        if email in {DEMO_CUSTOMER_EMAIL, DEMO_ADMIN_EMAIL}:
            return None

        hashed = await run_in_threadpool(password_hasher.hash, data.password.get_secret_value())
        user = await db.scalar(
            insert(User)
            .values(
                email=email, display_name=data.display_name, password_hash=hashed, role="customer"
            )
            .on_conflict_do_nothing(index_elements=[User.email])
            .returning(User)
        )
        if user is None:
            return None

        return await self.issue_session(db, user)

    async def login(self, db: AsyncSession, data: LoginRequest) -> SessionResponse | None:
        user = await db.scalar(select(User).where(User.email == data.email.lower()))
        if user is not None and user.is_demo and not self.allow_demo:
            user = None

        hashed = user.password_hash if user else self.dummy_hash
        password = data.password.get_secret_value()
        try:
            await run_in_threadpool(password_hasher.verify, hashed, password)
        except (InvalidHashError, VerificationError):
            return None

        if user is None:
            return None
        if password_hasher.check_needs_rehash(hashed):
            user.password_hash = await run_in_threadpool(password_hasher.hash, password)

        return await self.issue_session(db, user)

    async def issue_session(self, db: AsyncSession, user: User) -> SessionResponse:
        now = datetime.now(UTC).replace(microsecond=0)
        expires_at = now + self.lifetime
        session_id = uuid4()
        await db.execute(
            delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.expires_at <= now)
        )
        db.add(AuthSession(id=session_id, user_id=user.id, expires_at=expires_at))

        token = jwt.encode(
            {
                "iss": ISSUER,
                "aud": AUDIENCE,
                "sub": str(user.id),
                "jti": str(session_id),
                "iat": now,
                "exp": expires_at,
            },
            self.key,
            algorithm=ALGORITHM,
        )
        await db.commit()
        return SessionResponse(
            access_token=token,
            expires_in=int(self.lifetime.total_seconds()),
            user=UserResponse.model_validate(user),
        )

    def session_identity(self, token: str) -> tuple[int, UUID] | None:
        try:
            claims = jwt.decode(
                token,
                self.key,
                algorithms=[ALGORITHM],
                audience=AUDIENCE,
                issuer=ISSUER,
                options={"require": ["sub", "jti", "iat", "exp", "aud", "iss"]},
            )
            return int(claims["sub"]), UUID(claims["jti"])
        except (jwt.InvalidTokenError, ValueError, TypeError, OverflowError):
            return None

    async def current_user(self, db: AsyncSession, identity: tuple[int, UUID]) -> User | None:
        user_id, session_id = identity
        query = (
            select(User)
            .join(AuthSession)
            .where(
                User.id == user_id,
                AuthSession.id == session_id,
                AuthSession.expires_at > func.now(),
            )
        )
        if not self.allow_demo:
            query = query.where(User.is_demo.is_(False))
        return await db.scalar(query)

    async def logout(self, db: AsyncSession, identity: tuple[int, UUID]) -> None:
        user_id, session_id = identity
        await db.execute(
            delete(AuthSession).where(AuthSession.id == session_id, AuthSession.user_id == user_id)
        )
        await db.commit()


async def update_display_name(db: AsyncSession, user: User, display_name: str) -> User:
    user.display_name = display_name
    await db.commit()
    return user
