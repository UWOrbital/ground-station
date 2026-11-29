from collections.abc import Callable, Sequence
from pathlib import Path

import pytest
from references.callsigns import callsigns
from references.main_telemetry import main_telemetry


# main_commands uses the same path pattern but is left out: its seed rows currently fail
# MainCommand validation, which is unrelated to how the CSV is located.
@pytest.mark.parametrize("loader", [callsigns, main_telemetry])
def test_loaders_read_csv_regardless_of_cwd(
    loader: Callable[[], Sequence[object]], tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Check each seed loader finds its CSV next to the module, not relative to the cwd.

    :param loader: reference-data loader under test.
    :param tmp_path: an unrelated directory to run from.
    :param monkeypatch: used to change the working directory for the test.
    """
    monkeypatch.chdir(tmp_path)
    assert len(loader()) > 0
