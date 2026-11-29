from collections.abc import Callable, Sequence
from pathlib import Path

import pytest
from app.exceptions import DatabaseError
from references.callsigns import callsigns
from references.main_commands import main_commands
from references.main_telemetry import main_telemetry


@pytest.mark.parametrize(
    "loader",
    [
        callsigns,
        # The CSV is found and read; the failure is MainCommand rejecting the seed rows' params
        # (pre-existing on main). DatabaseError rather than FileNotFoundError proves the path works.
        pytest.param(
            main_commands,
            marks=pytest.mark.xfail(raises=DatabaseError, strict=True, reason="seed params fail validation"),
        ),
        main_telemetry,
    ],
)
def test_loaders_read_csv_regardless_of_cwd(
    loader: Callable[[], Sequence[object]], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Check each seed loader finds its CSV next to the module, not relative to the cwd.

    :param loader: reference-data loader under test.
    :param tmp_path: an unrelated directory to run from.
    :param monkeypatch: used to change the working directory for the test.
    """
    monkeypatch.chdir(tmp_path)
    rows = loader()
    assert len(rows) > 0
