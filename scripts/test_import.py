"""
Run with:  python -m unittest discover -s scripts

The idempotency tests need TEST_DATABASE_URL (a migrated database whose name contains
"test"; it is wiped). Without it they are reported as skipped.
"""

import os
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path

from stock_csv import CsvFormatError, parse_csv

HEADER = "date,symbol,name,sector,open,high,low,close,volume\n"
GOOD = "2026-01-02,AAA,A Ltd,IT,10,12,9,11,100"
SAMPLE = Path(__file__).resolve().parent.parent / "data" / "sample_stocks.csv"


def parse_lines(*lines: str, header: str = HEADER):
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "prices.csv"
        path.write_text(header + "\n".join(lines) + "\n", encoding="utf-8")
        return parse_csv(path)


class ValidationTests(unittest.TestCase):
    def assert_invalid(self, line: str, reason: str):
        result = parse_lines(line)
        self.assertEqual(result.rows, [])
        self.assertEqual([(s.line, s.kind) for s in result.skipped], [(2, "invalid")])
        self.assertIn(reason, result.skipped[0].reason)

    def test_valid_row(self):
        row = parse_lines(GOOD).rows[0]
        self.assertEqual((row.symbol, row.close, row.volume), ("AAA", Decimal("11"), 100))

    def test_rejects_bad_rows(self):
        cases = {
            "missing value": "2026-01-02,AAA,A Ltd,IT,10,12,9,11,",
            "does not exist": "2026-13-01,AAA,A Ltd,IT,10,12,9,11,100",
            "not YYYY-MM-DD": "02/01/2026,AAA,A Ltd,IT,10,12,9,11,100",
            "not a number": "2026-01-02,AAA,A Ltd,IT,ten,12,9,11,100",
            "not a finite number": "2026-01-02,AAA,A Ltd,IT,NaN,12,9,11,100",
            "must be positive": "2026-01-02,AAA,A Ltd,IT,10,12,9,-5,100",
            "high is below": "2026-01-02,AAA,A Ltd,IT,10,10.5,9,11,100",
            "low is above": "2026-01-02,AAA,A Ltd,IT,10,12,10.5,11,100",
            "non-negative whole number": "2026-01-02,AAA,A Ltd,IT,10,12,9,11,-1",
            "more than 2 decimal places": "2026-01-02,AAA,A Ltd,IT,10.001,12,9,11,100",
            "expected 9 fields": "2026-01-02,AAA,A Ltd,IT,10,12,9,11",
        }
        for reason, line in cases.items():
            with self.subTest(reason):
                self.assert_invalid(line, reason)

    def test_missing_column_fails_the_file(self):
        with self.assertRaises(CsvFormatError):
            parse_lines("x", header="date,symbol\n")

    def test_exact_duplicate_is_skipped(self):
        result = parse_lines(GOOD, GOOD)
        self.assertEqual(len(result.rows), 1)
        self.assertEqual([(s.line, s.kind) for s in result.skipped], [(3, "duplicate")])

    def test_first_valid_row_wins_a_conflict(self):
        result = parse_lines(GOOD, "2026-01-02,AAA,A Ltd,IT,10,12,9,10,100")
        self.assertEqual(result.rows[0].close, Decimal("11"))
        self.assertEqual([(s.line, s.kind) for s in result.skipped], [(3, "conflict")])

    def test_invalid_row_does_not_claim_the_date(self):
        result = parse_lines("2026-01-02,AAA,A Ltd,IT,10,12,9,11,", GOOD)
        self.assertEqual([row.line for row in result.rows], [3])

    def test_real_sample_file(self):
        result = parse_csv(SAMPLE)
        self.assertEqual((result.total_rows, len(result.rows)), (445, 441))
        self.assertEqual(
            [(s.line, s.kind) for s in result.skipped],
            [(145, "invalid"), (153, "duplicate"), (322, "invalid"), (395, "invalid")],
        )


@unittest.skipUnless(os.environ.get("TEST_DATABASE_URL"), "TEST_DATABASE_URL not set")
class IdempotencyTests(unittest.TestCase):
    def setUp(self):
        import psycopg

        from import_stocks import load, strip_prisma_params

        url = os.environ["TEST_DATABASE_URL"]
        self.assertIn("test", url.rsplit("/", 1)[-1])
        self.load = load
        self.connection = psycopg.connect(strip_prisma_params(url), autocommit=True)
        self.addCleanup(self.connection.close)
        self.connection.execute("TRUNCATE watchlist, stock_prices, instruments")

    def count(self, table: str) -> int:
        return self.connection.execute(f"SELECT count(*) FROM {table}").fetchone()[0]

    def test_second_run_inserts_nothing(self):
        rows = parse_csv(SAMPLE).rows
        first = self.load(self.connection, rows)
        second = self.load(self.connection, rows)
        self.assertEqual((first.inserted, first.already_present), (441, 0))
        self.assertEqual((second.inserted, second.already_present, second.conflicts), (0, 441, []))
        self.assertEqual((self.count("instruments"), self.count("stock_prices")), (8, 441))

    def test_changed_value_is_reported_and_not_overwritten(self):
        self.load(self.connection, parse_lines(GOOD).rows)
        result = self.load(self.connection, parse_lines("2026-01-02,AAA,A Ltd,IT,10,12,9,10,100").rows)
        self.assertEqual((result.inserted, len(result.conflicts)), (0, 1))
        close = self.connection.execute("SELECT close FROM stock_prices").fetchone()[0]
        self.assertEqual(close, Decimal("11.00"))


if __name__ == "__main__":
    unittest.main()
