from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.api.mcc.schemas.requests import CreateSessionRequest, UpdateSessionRequest
from app.api.mcc.schemas.responses import CurrentSessionResponse, SessionResponse, SessionsResponse
from app.api.mcc.services.scheduling import validate_manual_session_window
from app.config.data_values import DEFAULT_PAGE_LIMIT, DEFAULT_PAGE_OFFSET, MAX_PAGE_LIMIT
from app.data.enums.transactional import SessionSource, SessionStatus
from app.data.repositories.dal import DAL
from app.data.repositories.repositories import SessionRepository
from app.exceptions import InvalidStateError, NotFoundError
from app.mcc_keycloak.client import keycloak

sessions_router = APIRouter(tags=["MCC", "Sessions"])

SessionRepo = Annotated[SessionRepository, Depends(DAL.get_repo(DAL.sessions))]


@sessions_router.get("/", dependencies=[keycloak.require_auth])
async def get_sessions(
    sessions: SessionRepo,
    start_after: Annotated[datetime | None, Query()] = None,
    start_before: Annotated[datetime | None, Query()] = None,
    end_after: Annotated[datetime | None, Query()] = None,
    source: Annotated[SessionSource | None, Query()] = None,
    status: Annotated[SessionStatus | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE_LIMIT)] = DEFAULT_PAGE_LIMIT,
    offset: Annotated[int, Query(ge=0)] = DEFAULT_PAGE_OFFSET,
) -> SessionsResponse:
    """
    Retrieve sessions, optionally filtered by time range, source, and status

    :param sessions: injected Session repository
    :param start_after: only return sessions starting at or after this time
    :param start_before: only return sessions starting before this time
    :param end_after: only return sessions ending after this time
    :param source: only return sessions with this source (predicted or manual)
    :param status: only return sessions with this status
    :param limit: maximum number of sessions to return
    :param offset: number of sessions to skip
    :return: matching session entries
    """
    items = await sessions.get_in_range(
        start_after, start_before, limit, offset, end_after=end_after, source=source, status=status
    )
    return SessionsResponse(data=items)


@sessions_router.get("/current", dependencies=[keycloak.require_auth])
async def get_current_session(sessions: SessionRepo) -> CurrentSessionResponse:
    """
    Retrieve the session in progress, or the next upcoming session

    :param sessions: injected Session repository
    :return: the current or next session, or null if there is none
    """
    return CurrentSessionResponse(data=await sessions.get_current_or_next())


@sessions_router.get("/{session_id}", dependencies=[keycloak.require_auth])
async def get_session_by_id(session_id: UUID, sessions: SessionRepo) -> SessionResponse:
    """
    Retrieve a single session by ID

    :param session_id: UUID of the session to retrieve
    :param sessions: injected Session repository
    :return: the matching session
    """
    try:
        session = await sessions.get_by_id(session_id)
    except ValueError as e:
        raise NotFoundError(str(e)) from e
    return SessionResponse(data=session)


@sessions_router.post("/", dependencies=[keycloak.require_admin])
async def create_session(request: CreateSessionRequest, sessions: SessionRepo) -> SessionResponse:
    """
    Create a manual session, e.g. a test session to queue commands against

    :param request: start and end time of the new session
    :param sessions: injected Session repository
    :return: the created session
    """
    await validate_manual_session_window(request.start_time, request.end_time)
    session = await sessions.create({**request.model_dump(), "source": SessionSource.MANUAL})
    return SessionResponse(data=session)


@sessions_router.patch("/{session_id}", dependencies=[keycloak.require_admin])
async def update_session(session_id: UUID, request: UpdateSessionRequest, sessions: SessionRepo) -> SessionResponse:
    """
    Move a manual session that has not yet reached its lockout window

    :param session_id: UUID of the session to update
    :param request: new start and/or end time; omitted fields are unchanged
    :param sessions: injected Session repository
    :return: the updated session
    """
    try:
        session = await sessions.get_by_id(session_id)
    except ValueError as e:
        raise NotFoundError(str(e)) from e
    if session.source != SessionSource.MANUAL:
        raise InvalidStateError("Only manual sessions can be edited")
    # Statuses only advance at start_time and end_time, so this also covers running and finished sessions
    if sessions.is_locked_out(session.start_time):
        raise InvalidStateError("Session is locked out, running, or finished and can no longer be edited")

    start_time = request.start_time or session.start_time
    end_time = request.end_time or session.end_time
    await validate_manual_session_window(start_time, end_time, exclude_id=session_id)
    updated = await sessions.update(session_id, {"start_time": start_time, "end_time": end_time})
    return SessionResponse(data=updated)
