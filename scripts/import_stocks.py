"""
Import the price CSV into PostgreSQL.

    python scripts/import_stocks.py [path/to/file.csv]

Safe to run repeatedly: existing (symbol, date) records are never duplicated or
overwritten. The whole file is loaded in one transaction.
"""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import psycopg

from stock_csv import CsvFormatError, ParseResult, PriceRow, Skip, parse_csv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CSV = PROJECT_ROOT / "data" / "sample_stocks.csv"
PRISMA_ONLY_PARAMS = {"schema", "connection_limit", "pool_timeout", "pgbouncer"}


@dataclass
class LoadResult:
    inserted: int = 0
    already_present: int = 0
    conflicts: list[Skip] = field(default_factory=list)


def database_url() -> str:
    url = os.environ.get("DATABASE_URL") or read_env_file(PROJECT_ROOT / ".env").get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set (export it or add it to .env).")
    return strip_prisma_params(url)


def read_env_file(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    pairs = (line.split("=", 1) for line in path.read_text(encoding="utf-8").splitlines() if "=" in line)
    return {key.strip(): value.strip().strip("\"'") for key, value in pairs if not key.lstrip().startswith("#")}


def strip_prisma_params(url: str) -> str:
    """Prisma accepts query parameters that libpq rejects."""
    parts = urlsplit(url)
    query = [(key, value) for key, value in parse_qsl(parts.query) if key not in PRISMA_ONLY_PARAMS]
    return urlunsplit(parts._replace(query=urlencode(query)))


def upsert_instrument(cursor: psycopg.Cursor, row: PriceRow) -> tuple[int, str, str]:
    cursor.execute(
        "INSERT INTO instruments (symbol, name, sector) VALUES (%s, %s, %s) ON CONFLICT (symbol) DO NOTHING",
        (row.symbol, row.name, row.sector),
    )
    cursor.execute("SELECT id, name, sector FROM instruments WHERE symbol = %s", (row.symbol,))
    return cursor.fetchone()


def load_row(cursor: psycopg.Cursor, instrument_id: int, row: PriceRow, result: LoadResult) -> None:
    cursor.execute(
        """
        INSERT INTO stock_prices (instrument_id, date, open, high, low, close, volume)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        ON CONFLICT (instrument_id, date) DO NOTHING
        """,
        (instrument_id, row.date, *row.values),
    )
    if cursor.rowcount == 1:
        result.inserted += 1
        return
    cursor.execute(
        "SELECT open, high, low, close, volume FROM stock_prices WHERE instrument_id = %s AND date = %s",
        (instrument_id, row.date),
    )
    if cursor.fetchone() == row.values:
        result.already_present += 1
    else:
        result.conflicts.append(
            Skip(row.line, "conflict", f"database holds different values for {row.symbol} {row.date}; kept")
        )


def load(connection: psycopg.Connection, rows: list[PriceRow]) -> LoadResult:
    result = LoadResult()
    instruments: dict[str, tuple[int, str, str]] = {}
    with connection.transaction(), connection.cursor() as cursor:
        for row in rows:
            if row.symbol not in instruments:
                instruments[row.symbol] = upsert_instrument(cursor, row)
            instrument_id, name, sector = instruments[row.symbol]
            if (name, sector) != (row.name, row.sector):
                result.conflicts.append(
                    Skip(row.line, "conflict", f"database holds a different name/sector for {row.symbol}; kept")
                )
                continue
            load_row(cursor, instrument_id, row, result)
    return result


def report(parsed: ParseResult, loaded: LoadResult) -> None:
    skipped = sorted(parsed.skipped + loaded.conflicts, key=lambda skip: skip.line)
    for skip in skipped:
        print(f"  line {skip.line}: skipped ({skip.kind}) - {skip.reason}")

    count = lambda kind: sum(skip.kind == kind for skip in skipped)
    print(f"Total rows: {parsed.total_rows}")
    print(f"Successfully imported: {loaded.inserted}")
    print(f"Already in database (unchanged): {loaded.already_present}")
    print(f"Skipped invalid rows: {count('invalid')}")
    print(f"Duplicate rows: {count('duplicate')}")
    print(f"Conflicting rows: {count('conflict')}")
    print("Failed rows: 0")
    print("Import completed.")


def main(argv: list[str]) -> int:
    path = Path(argv[1]) if len(argv) > 1 else DEFAULT_CSV
    url = database_url()
    print(f"Import started: {path.name}")
    try:
        parsed = parse_csv(path)
        with psycopg.connect(url) as connection:
            loaded = load(connection, parsed.rows)
    except (OSError, CsvFormatError) as error:
        print(f"Import failed: cannot read the CSV: {error}", file=sys.stderr)
        return 1
    except psycopg.Error as error:
        print(f"Import failed, nothing was written (transaction rolled back): {error}", file=sys.stderr)
        return 1
    report(parsed, loaded)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
