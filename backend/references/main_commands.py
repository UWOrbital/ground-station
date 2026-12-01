import csv
from pathlib import Path

from app.data.models.main_models import MainCommand


# TODO: Pull this from a config file so that it's synced with the OBC
def main_commands() -> list[MainCommand]:
    """
    Returns the list of main commands, read from the bundled CSV.

    :return: one model instance per CSV row.
    """
    with open(Path(__file__).parent / "csvs" / "main_commands.csv", newline="") as csvfile:
        file = csv.reader(csvfile)
        return [
            MainCommand(
                id=int(row[0]),
                name=row[1],
                params=row[2].strip() or None,
                format=row[3].strip() or None,
                data_size=int(row[4]),
                total_size=int(row[5]),
            )
            for row in file
        ]
