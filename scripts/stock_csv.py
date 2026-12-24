"""Parsing and validation of the price CSV. Pure functions: no database access."""

from __future__ import annotations

import csv
import re
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

REQUIRED_COLUMNS = ("date", "symbol", "name", "sector", "open", "high", "low", "close", "volume")
PRICE_COLUMNS = ("open", "high", "low", "close")

DATE_PATTERN = re.compile(r"\d{4}-\d{2}-\d{2}")
SYMBOL_PATTERN = re.compile(r"[A-Z0-9&-]{1,32}")
VOLUME_PATTERN = re.compile(r"\d+")
TEXT_LIMITS = {"name": 200, "sector": 100}
MAX_PRICE = Decimal("9999999999.99")  # NUMERIC(12,2)
MAX_VOLUME = 2**63 - 1  # BIGINT


class RowError(ValueError):
    """A row that must be skipped; the message is the logged reason."""


class CsvFormatError(ValueError):
    """The file as a whole cannot be imported."""


@dataclass(frozen=True)
class PriceRow:
    line: int
    date: date
    symbol: str
    name: str
    sector: str
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int

    @property
    def key(self) -> tuple[str, date]:
        return (self.symbol, self.date)

    @property
    def values(self) -> tuple[Decimal, Decimal, Decimal, Decimal, int]:
        return (self.open, self.high, self.low, self.close, self.volume)


@dataclass(frozen=True)
class Skip:
    line: int
    kind: str  # "invalid" | "duplicate" | "conflict"
    reason: str


@dataclass
class ParseResult:
    total_rows: int = 0
    rows: list[PriceRow] = field(default_factory=list)
    skipped: list[Skip] = field(default_factory=list)


def parse_price(column: str, text: str) -> Decimal:
    try:
        value = Decimal(text)
    except InvalidOperation:
        raise RowError(f"{column} is not a number: {text!r}") from None
    if not value.is_finite():
        raise RowError(f"{column} is not a finite number: {text!r}")
    if value <= 0:
        raise RowError(f"{column} must be positive, got {text}")
    if value > MAX_PRICE:
        raise RowError(f"{column} is too large: {text}")
    if value != value.quantize(Decimal("0.01")):
        # Reject rather than let the database round it silently.
        raise RowError(f"{column} has more than 2 decimal places: {text}")
    return value


def parse_row(line: int, record: dict[str, str]) -> PriceRow:
    values = {column: record[column].strip() for column in REQUIRED_COLUMNS}

    missing = [column for column, value in values.items() if not value]
    if missing:
        raise RowError(f"missing value for: {', '.join(missing)}")

    if not DATE_PATTERN.fullmatch(values["date"]):
        raise RowError(f"date is not YYYY-MM-DD: {values['date']!r}")
    try:
        day = date.fromisoformat(values["date"])
    except ValueError:
        raise RowError(f"date does not exist: {values['date']}") from None

    symbol = values["symbol"].upper()
    if not SYMBOL_PATTERN.fullmatch(symbol):
        raise RowError(f"invalid symbol: {values['symbol']!r}")
    for column, limit in TEXT_LIMITS.items():
        if len(values[column]) > limit:
            raise RowError(f"{column} is longer than {limit} characters")

    prices = {column: parse_price(column, values[column]) for column in PRICE_COLUMNS}
    if prices["high"] < max(prices["open"], prices["close"], prices["low"]):
        raise RowError("high is below open, close or low")
    if prices["low"] > min(prices["open"], prices["close"], prices["high"]):
        raise RowError("low is above open, close or high")

    if not VOLUME_PATTERN.fullmatch(values["volume"]):
        raise RowError(f"volume is not a non-negative whole number: {values['volume']!r}")
    volume = int(values["volume"])
    if volume > MAX_VOLUME:
        raise RowError(f"volume is too large: {values['volume']}")

    return PriceRow(line, day, symbol, values["name"], values["sector"], volume=volume, **prices)


def parse_csv(path: Path) -> ParseResult:
    """
    Validate every row, then de-duplicate the valid ones.

    Duplicate policy: the first VALID row in file order wins for a (symbol, date).
    A later identical row is a duplicate; a later different row is a conflict. Both are
    skipped and logged. Invalid rows never claim a (symbol, date).
    """
    result = ParseResult()
    accepted: dict[tuple[str, date], PriceRow] = {}
    instruments: dict[str, tuple[str, str]] = {}

    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.reader(handle)
        header = [column.strip().lower() for column in next(reader, [])]
        absent = [column for column in REQUIRED_COLUMNS if column not in header]
        if absent:
            raise CsvFormatError(f"missing required column(s): {', '.join(absent)}")
        if len(set(header)) != len(header):
            raise CsvFormatError("the header contains duplicate column names")

        for cells in reader:
            line = reader.line_num
            result.total_rows += 1
            try:
                if len(cells) != len(header):
                    raise RowError(f"expected {len(header)} fields, found {len(cells)}")
                row = parse_row(line, dict(zip(header, cells)))
            except RowError as error:
                result.skipped.append(Skip(line, "invalid", str(error)))
                continue

            earlier = accepted.get(row.key)
            identity = (row.name, row.sector)
            if earlier is not None:
                same = earlier.values == row.values and (earlier.name, earlier.sector) == identity
                kind = "duplicate" if same else "conflict"
                label = "exact duplicate of" if same else "conflicts with"
                result.skipped.append(
                    Skip(line, kind, f"{label} line {earlier.line} ({row.symbol} {row.date}); first row kept")
                )
            elif instruments.setdefault(row.symbol, identity) != identity:
                result.skipped.append(
                    Skip(line, "conflict", f"name/sector differ from earlier rows for {row.symbol}")
                )
            else:
                accepted[row.key] = row

    result.rows = list(accepted.values())
    return result
