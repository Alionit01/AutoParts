import logging
from typing import Literal

from asyncpg import PostgresError
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.exc import SQLAlchemyError

from app.database import check_database

router = APIRouter(tags=["system"])
logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: Literal["ok", "unavailable"]
    database: Literal["ok", "unavailable"]


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={503: {"model": HealthResponse, "description": "PostgreSQL is unavailable"}},
    summary="Check API and PostgreSQL readiness",
)
async def health(request: Request) -> HealthResponse | JSONResponse:
    try:
        await check_database(request.app.state.database)
    except (SQLAlchemyError, PostgresError, OSError) as exc:
        logger.warning("PostgreSQL readiness check failed (%s)", type(exc).__name__)
        response = HealthResponse(status="unavailable", database="unavailable")
        return JSONResponse(status_code=503, content=response.model_dump())

    return HealthResponse(status="ok", database="ok")
