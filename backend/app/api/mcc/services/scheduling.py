from datetime import datetime
from uuid import UUID

from app.data.models.transactional_models import Session
from app.data.repositories.dal import DAL
from app.exceptions import InvalidArgumentError, InvalidStateError


def assert_not_locked_out(session: Session) -> None:
    """
    Raises InvalidStateError if the given session is locked out.

    :param session: Target session.
    :raises InvalidStateError: if the session is locked out.
    """
    if DAL.sessions().is_locked_out(session.start_time):
        raise InvalidStateError("Session is within its lockout window; command scheduling is frozen")


async def validate_manual_session_window(
    start_time: datetime, end_time: datetime, exclude_id: UUID | None = None
) -> None:
    """
    Checks that a manual session window is valid to create or move a session into.

    :param start_time: proposed session start
    :param end_time: proposed session end
    :param exclude_id: session being edited, so it does not overlap itself
    :raises InvalidArgumentError: if the window is empty or starts within the lockout window
    :raises InvalidStateError: if the window overlaps another session
    """
    if start_time >= end_time:
        raise InvalidArgumentError("start_time must be before end_time")
    sessions = DAL.sessions()
    if sessions.is_locked_out(start_time):
        raise InvalidArgumentError("start_time must be after the lockout window")
    if await sessions.has_overlap(start_time, end_time, exclude_id):
        raise InvalidStateError("Session overlaps an existing session")
