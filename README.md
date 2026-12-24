# Mini Morning Brief

A small full-stack app: pick fictional stocks for a watchlist and read a factual daily brief with calculated facts, rule-based flags and one plain sentence per stock. It gives no recommendations, price targets or predictions.

| | |
|---|---|
| Live application | <https://mini-morning-brief-flax.vercel.app> |
| Live API | <https://mini-morning-brief-api.onrender.com> ([health](https://mini-morning-brief-api.onrender.com/health)) |

The API runs on a free plan that sleeps when idle, so the first request can take about a minute.

## Features

- Morning brief: close, day change %, volume ratio, previous 20-day high and low, flags, sentence.
- Summary counts of watched stocks and of Critical, Caution and Info flags.
- Watchlist page with search, add and remove.
- Historical date picker (optional extra 1).
- GitHub Actions test workflow (optional extra 2).
- Responsive layout with loading, empty and error states.

## Architecture

```
Browser ── Next.js (apps/web)
   │  REST + JSON
   ▼
NestJS API (apps/api) ── Prisma ── PostgreSQL
                                        ▲
                 Python importer ───────┘  (data/sample_stocks.csv)
```

Inside the API, the brief is split so each part can be read and tested alone:

| File (under `apps/api/src/modules/brief`) | Responsibility |
|---|---|
| `brief.repository.ts` | The only SQL access: each watched stock's last 21 sessions up to the date |
| `engine/brief-engine.ts` | Pure calculation of one stock's facts |
| `engine/flag-engine.ts` | Flag rules and severity |
| `engine/ordering.ts` | Card order |
| `engine/sentence.ts` | Sentence templates |
| `brief.presenter.ts` | Rounding and response shape |

**Stack:** TypeScript 5.9, Node 22, NestJS 11, Prisma 6, PostgreSQL 17, decimal.js, Next.js 16, React 19, Tailwind CSS 4, lucide-react, Python 3 + psycopg 3, Jest 30, Supertest.

```
apps/api        NestJS REST API (src/) and API integration tests (test/)
apps/web        Next.js app: app/, components/, hooks/, lib/, services/, types/
prisma/         schema.prisma and migrations
scripts/        CSV import job and its tests
data/           sample_stocks.csv, exactly as downloaded
```

## Run with Docker

Needs Docker with Compose. Ports 3000, 4000 and 5433 must be free.

```bash
docker compose up --build
```

This starts PostgreSQL, applies migrations, starts the API, imports the CSV, then starts the frontend. Open <http://localhost:3000>. The API is on <http://localhost:4000>.

```bash
docker compose run --rm import   # import again (inserts nothing the second time)
docker compose down              # stop
docker compose down -v           # stop and delete the database
```

## Run without Docker

Needs Node 22.9+, Python 3.11+ and a PostgreSQL 14+ database.

```bash
npm install
cp .env.example .env             # set DATABASE_URL to your database
npm run db:generate -w api
npm run db:migrate
python -m venv .venv
.venv/bin/pip install -r scripts/requirements.txt     # Windows: .venv\Scripts\pip
.venv/bin/python scripts/import_stocks.py             # Windows: .venv\Scripts\python
npm run dev:api                  # http://localhost:4000
npm run dev:web                  # http://localhost:3000 (second terminal)
```

`npm run dev:api` compiles once and restarts when `dist/` changes; rebuild to pick up source edits.

## Configuration

| Variable | Used by | Meaning |
|---|---|---|
| `DATABASE_URL` | API, importer | PostgreSQL connection string. Required. For hosted databases include `sslmode=require` |
| `PORT` | API | Default 4000 |
| `NODE_ENV` | API | `production` makes `CORS_ORIGINS` mandatory |
| `CORS_ORIGINS` | API | Comma-separated allowed browser origins |
| `NEXT_PUBLIC_API_URL` | Web | Public API address, fixed at build time |
| `TEST_DATABASE_URL` | Tests | A disposable database with "test" in its name. **It is wiped** |

The API refuses to start when a required variable is missing.

## Database

| Table | Columns | Rules |
|---|---|---|
| `instruments` | id, symbol, name, sector, created_at, updated_at | symbol unique |
| `stock_prices` | id, instrument_id, date, open, high, low, close, volume, created_at | unique (instrument_id, date); index on date; prices `NUMERIC(12,2)`, volume `BIGINT`; CHECK constraints for positive prices, high/low ordering and volume ≥ 0; deleting an instrument with prices is restricted |
| `watchlist` | id, instrument_id, created_at | instrument_id unique; removed with its instrument |

The schema is created only through migrations (`prisma/migrations`): `npm run db:migrate`.

## Data import

The sample file came from the assessment's Google Sheet:

```bash
curl -L -o data/sample_stocks.csv "https://docs.google.com/spreadsheets/d/17tg5B1KewKy6khCKqIcUc-s8dcbr5ugDN1pW_F8msoY/export?format=csv"
```

It is committed unchanged; all cleaning happens during import. Run it with `python scripts/import_stocks.py [file.csv]`.

**Result on the sample file:** 445 rows, 441 imported, 3 invalid, 1 duplicate, 0 conflicts, 0 failed. A second run imports 0 and reports 441 already present.

| Line | Row | Why it was skipped |
|---|---|---|
| 145 | BHARATCHEM 2026-12-11 | volume missing (line 176 holds a valid row for the same day, which is imported) |
| 153 | ALPHAENG 2026-11-04 | exact duplicate of line 7 |
| 322 | CORALBANK 2026-13-01 | date does not exist |
| 395 | EVERGREENFMCG 2026-12-04 | close is -5 (line 177 is the valid row for that day) |

### Invalid-row policy

A row is skipped, with its line number and reason logged, when it has the wrong number of fields; any required value is missing; the date is not a real `YYYY-MM-DD` date; a price is not a finite positive number with at most 2 decimals; high is below open, close or low; low is above open, close or high; or volume is not a non-negative whole number. Nothing is repaired or guessed. A missing column fails the whole file.

### Duplicate-row policy

Rows are validated first, so an invalid row never claims a (symbol, date). Then:

- **Exact duplicate:** skipped and logged.
- **Conflict** (same symbol and date, different values): the first valid row in file order wins; later ones are skipped and logged.
- **Conflict with the database** (a re-import with changed values): the stored row is kept and the difference is logged. Nothing is overwritten.

The whole file loads in one transaction, so a database failure leaves nothing half-written.

## Brief calculations

All use the stock's **own trading sessions** up to the brief date (default: the latest date in the data). "Previous 20" excludes the brief date.

| Fact | Formula |
|---|---|
| Close | close on the brief date |
| Day change % | (close − previous session close) / previous close × 100 |
| Volume ratio | volume / average volume of previous 20 sessions |
| 20-day high / low | highest / lowest **close** of previous 20 sessions |

| Flag | Level | Rule |
|---|---|---|
| Large move | Critical | \|day change\| ≥ 5% |
| Notable move | Caution | 2% ≤ \|day change\| < 5% |
| Volume spike | Caution | volume ratio ≥ 2.0 |
| New 20-day high | Info | close > previous 20-day high |
| New 20-day low | Info | close < previous 20-day low |

**Order:** highest severity, then larger absolute day change, then symbol.

**Exactness:** arithmetic uses decimals, and thresholds are compared by cross-multiplying (`|close − prev| × 100 ≥ 5 × prev`), so there is no division before a comparison. In plain floating point, a move from 67 to 70.35 evaluates to 4.999999999999991% and would miss the 5% flag. Values are rounded to 2 decimals only in the response. A consequence: a move of 4.999% displays as 5.00% and is correctly only "Notable".

### Interpretations of the specification

- Fewer than 21 sessions: `NOT_ENOUGH_HISTORY`, no flags and no 20-day facts. Close and day change are still shown, because they need no 20-day history.
- A watched stock with no session on the selected date: `NO_DATA_ON_DATE`, rather than showing an older price as if it were that day's.
- A date on which no stock traded: HTTP 404.
- Summary tiles count flags, not stocks.

## API

| Method and path | Result | Errors |
|---|---|---|
| `GET /` | API name and list of endpoints | |
| `GET /health` | `{ status, database }` | 503 database unreachable |
| `GET /instruments` | `{ instruments: [{ symbol, name, sector }] }` | |
| `GET /watchlist` | `{ items: [{ symbol, name, sector, addedAt }] }` | |
| `POST /watchlist` `{ "symbol": "ALPHAENG" }` | 201 with the added item | 400 invalid body, 404 unknown symbol, 409 already added |
| `DELETE /watchlist/:symbol` | `{ message }` | 404 not in watchlist |
| `GET /brief?date=YYYY-MM-DD` | `{ date, dataAsOf, stocks: [...] }` | 400 bad date, 404 no data |
| `GET /brief/dates` | `{ dates: [...] }`, newest first | |

Errors always look like `{ "statusCode": 409, "error": "CONFLICT", "message": "..." }`.

A stock in the brief:

```json
{
  "symbol": "ALPHAENG", "name": "Alpha Engineering Ltd", "sector": "Capital Goods",
  "status": "AVAILABLE", "message": null,
  "close": 1412.71, "dayChangePercent": 3.2, "volumeRatio": 2.64,
  "high20Day": 1385.55, "low20Day": 1274,
  "flags": [
    { "type": "NOTABLE_MOVE", "level": "CAUTION" },
    { "type": "VOLUME_SPIKE", "level": "CAUTION" },
    { "type": "NEW_20_DAY_HIGH", "level": "INFO" }
  ],
  "sentence": "ALPHAENG closed at ₹1,412.71, up 3.20%, on 2.64 times its 20-day average volume."
}
```

## Tests

```bash
npm test            # 36 unit tests: engine, flags, ordering, sentences (no database)
npm run test:e2e    # 24 API tests against TEST_DATABASE_URL
python -m unittest discover -s scripts   # 9 import tests
```

The API tests and the 2 idempotency tests need a test database. After `npm install`, with `.env` copied from `.env.example`:

```bash
docker compose up -d db
docker compose exec db createdb -U brief brief_test
npm run db:generate -w api
```

The API tests apply migrations themselves. The idempotency tests expect them applied already, so run the API tests first; without `TEST_DATABASE_URL` in the environment they are skipped.

Last local run: 36/36, 24/24 and 9/9 passed. In addition, a one-off independent Python recalculation from the CSV matched the API on all 61 trading dates (488 cards, 0 differences).

## Deployment

Deployed on 24 December 2026: PostgreSQL on Neon and the API on Render (both Singapore), the frontend on Vercel. Pushes to `main` redeploy the frontend automatically; the API is redeployed from Render with **Manual Deploy → Deploy latest commit**. After deploying, the live API matched an independent recalculation on all 61 trading dates, and add, remove, duplicate, unknown-symbol and bad-date requests returned the expected responses.

To deploy it again from scratch (the order matters):

1. **Database (Neon):** create a free project and copy the connection string (with `sslmode=require`).
2. **Load it** from your machine:
   ```bash
   # PowerShell: $env:DATABASE_URL="<neon url>"
   export DATABASE_URL="<neon url>"
   npx prisma migrate deploy --schema prisma/schema.prisma
   python scripts/import_stocks.py
   ```
3. **API (Render):** New → Blueprint → this repository (`render.yaml`). Enter `DATABASE_URL`; set `CORS_ORIGINS` to the Vercel URL (a placeholder until step 4).
4. **Frontend (Vercel):** import the repository, set **Root Directory** to `apps/web`, add `NEXT_PUBLIC_API_URL` = the Render URL, deploy.
5. Put the exact Vercel origin into Render's `CORS_ORIGINS` and redeploy the API.
6. **Verify:** `/health`, `/instruments`, add and remove a stock, read the brief, check on a phone and in a private window.
7. Update the URLs at the top of this file.

## Design decisions

- **Pure engine, thin service.** The business rules have no framework or database code.
- **The database enforces integrity** (unique and CHECK constraints), so correctness does not depend on every writer behaving. Duplicate watchlist adds rely on the unique constraint, which is safe under concurrent requests.
- **Python importer, separate from the API.** It is a batch job, run when data changes.
- **Deterministic templates** for sentences; no AI model is involved at runtime.
- **Calculate on request.** With 8 stocks and 21 rows each, caching would add complexity for no visible gain.
- **Hand-written Tailwind components** instead of shadcn/ui: the UI needs only a few simple elements.

## Known limitations

- One shared watchlist and no authentication: anyone who can reach a deployed site can change it.
- No rate limiting.
- Free hosting sleeps when idle, so a first request can take up to a minute.
- Frontend types are copied from the API by hand.
- No automated UI tests; the UI was checked manually at desktop and mobile widths.
- `npm audit` reports 4 high advisories in `deepmerge-ts` and `effect`, pulled in by the Prisma 6 CLI. It reads only this project's own configuration, not user input. The offered fix is a major upgrade to Prisma 7.

## With more time

Per-user watchlists with sign-in, rate limiting, shared API types (or an OpenAPI-generated client), component and browser tests, a Prisma 7 upgrade, and continuous deployment.

## Development time and tooling

The initial implementation was generated with an AI coding assistant on 24 December 2026, in well under an hour of machine time. Time spent by the author reviewing, deploying and changing it: _to be filled in_.
