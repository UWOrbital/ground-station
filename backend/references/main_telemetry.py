import csv
from pathlib import Path

from app.data.models.main_models import MainTelemetry


def main_telemetry() -> list[MainTelemetry]:
    """
    Returns the list of main telemetry, read from the bundled CSV.

    :return: one model instance per CSV row.
    """
    with open(Path(__file__).parent / "csvs" / "telemetry.csv", newline="") as csvfile:
        file = csv.reader(csvfile)
        return [
            MainTelemetry(
                id=int(row[0]),
                name=row[1],
                format=row[2],
                data_size=int(row[3]),
                total_size=int(row[4]),
            )
            for row in file
        ]
