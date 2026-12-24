-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "instruments" (
    "id" SERIAL NOT NULL,
    "symbol" VARCHAR(32) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "sector" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "instruments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_prices" (
    "id" SERIAL NOT NULL,
    "instrument_id" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "open" DECIMAL(12,2) NOT NULL,
    "high" DECIMAL(12,2) NOT NULL,
    "low" DECIMAL(12,2) NOT NULL,
    "close" DECIMAL(12,2) NOT NULL,
    "volume" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watchlist" (
    "id" SERIAL NOT NULL,
    "instrument_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "watchlist_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "instruments_symbol_key" ON "instruments"("symbol");

-- CreateIndex
CREATE INDEX "stock_prices_date_idx" ON "stock_prices"("date");

-- CreateIndex
CREATE UNIQUE INDEX "stock_prices_instrument_id_date_key" ON "stock_prices"("instrument_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "watchlist_instrument_id_key" ON "watchlist"("instrument_id");

-- AddForeignKey
ALTER TABLE "stock_prices" ADD CONSTRAINT "stock_prices_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlist" ADD CONSTRAINT "watchlist_instrument_id_fkey" FOREIGN KEY ("instrument_id") REFERENCES "instruments"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Data integrity rules Prisma cannot express; they apply to any writer, not only the importer.
ALTER TABLE "stock_prices"
  ADD CONSTRAINT "stock_prices_positive_prices" CHECK ("open" > 0 AND "high" > 0 AND "low" > 0 AND "close" > 0),
  ADD CONSTRAINT "stock_prices_ohlc_order" CHECK ("high" >= GREATEST("open", "close", "low") AND "low" <= LEAST("open", "close", "high")),
  ADD CONSTRAINT "stock_prices_volume_non_negative" CHECK ("volume" >= 0);
