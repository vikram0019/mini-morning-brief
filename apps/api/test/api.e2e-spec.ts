import 'reflect-metadata';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/database/prisma.service';

/**
 * Runs the real HTTP API against a real PostgreSQL database.
 * The database named by TEST_DATABASE_URL is wiped, so its name must contain "test".
 */
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.includes('test')) {
  throw new Error('Set TEST_DATABASE_URL to a disposable database whose name contains "test".');
}
process.env.DATABASE_URL = url;

const day = (index: number) => new Date(Date.UTC(2026, 0, 1 + index));
const iso = (index: number) => day(index).toISOString().slice(0, 10);

/** 21 sessions (20 flat at 100) then the given final close and volume. */
function sessions(instrumentId: number, finalClose: number, finalVolume: number) {
  return Array.from({ length: 21 }, (_, i) => {
    const close = i === 20 ? finalClose : 100;
    const volume = BigInt(i === 20 ? finalVolume : 1000);
    return { instrumentId, date: day(i), open: close, high: close, low: close, close, volume };
  });
}

describe('API', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const root = path.resolve(__dirname, '../../..');
    execSync('npx prisma migrate deploy --schema prisma/schema.prisma', { cwd: root, env: process.env });

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app, ['http://allowed.example']);
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.watchlistEntry.deleteMany();
    await prisma.stockPrice.deleteMany();
    await prisma.instrument.deleteMany();
    const create = (symbol: string) =>
      prisma.instrument.create({ data: { symbol, name: `${symbol} Ltd`, sector: 'Test' } });
    const calm = await create('CALM');
    const jump = await create('JUMP');
    const fresh = await create('NEWCO');
    await prisma.stockPrice.createMany({
      data: [...sessions(calm.id, 101, 1000), ...sessions(jump.id, 110, 3000), ...sessions(fresh.id, 120, 1000).slice(-5)],
    });
  }, 60_000);

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(async () => {
    await prisma.watchlistEntry.deleteMany();
  });

  it('GET / describes the API', async () => {
    const { body } = await http().get('/').expect(200);
    expect(body.endpoints).toContain('/brief');
  });

  it('GET /health reports the database', async () => {
    await http().get('/health').expect(200, { status: 'ok', database: 'up' });
  });

  it('GET /instruments lists stocks by symbol', async () => {
    const { body } = await http().get('/instruments').expect(200);
    expect(body.instruments.map((i: { symbol: string }) => i.symbol)).toEqual(['CALM', 'JUMP', 'NEWCO']);
  });

  it('adds, lists and removes watchlist entries', async () => {
    await http().post('/watchlist').send({ symbol: ' jump ' }).expect(201);
    const { body } = await http().get('/watchlist').expect(200);
    expect(body.items).toEqual([expect.objectContaining({ symbol: 'JUMP', name: 'JUMP Ltd' })]);
    await http().delete('/watchlist/jump').expect(200);
    await http().get('/watchlist').expect(200, { items: [] });
  });

  it('rejects a duplicate entry with 409', async () => {
    await http().post('/watchlist').send({ symbol: 'JUMP' }).expect(201);
    const { body } = await http().post('/watchlist').send({ symbol: 'JUMP' }).expect(409);
    expect(body).toEqual({ statusCode: 409, error: 'CONFLICT', message: 'JUMP is already in your watchlist.' });
    expect(await prisma.watchlistEntry.count()).toBe(1);
  });

  it('returns 404 for unknown symbols and absent entries', async () => {
    await http().post('/watchlist').send({ symbol: 'NOPE' }).expect(404);
    await http().delete('/watchlist/CALM').expect(404);
  });

  it.each([{}, { symbol: '' }, { symbol: 42 }, { symbol: 'CALM', extra: true }])(
    'rejects the invalid body %j with 400',
    async (body) => {
      await http().post('/watchlist').send(body).expect(400);
    },
  );

  it('rejects malformed JSON with 400', async () => {
    await http().post('/watchlist').set('Content-Type', 'application/json').send('{bad').expect(400);
  });

  it('returns an empty brief for an empty watchlist', async () => {
    await http().get('/brief').expect(200, { date: iso(20), dataAsOf: iso(20), stocks: [] });
  });

  it('calculates and orders the brief from database rows', async () => {
    for (const symbol of ['CALM', 'NEWCO', 'JUMP']) {
      await http().post('/watchlist').send({ symbol }).expect(201);
    }
    const { body } = await http().get('/brief').expect(200);
    expect(body.stocks.map((s: { symbol: string }) => s.symbol)).toEqual(['JUMP', 'CALM', 'NEWCO']); // Info outranks a bigger unflagged move
    expect(body.stocks[0]).toMatchObject({
      status: 'AVAILABLE',
      close: 110,
      dayChangePercent: 10,
      volumeRatio: 3,
      high20Day: 100,
      low20Day: 100,
      sentence: 'JUMP closed at ₹110.00, up 10.00%, on 3.00 times its 20-day average volume.',
    });
    expect(body.stocks[0].flags.map((f: { type: string }) => f.type)).toEqual([
      'LARGE_MOVE',
      'VOLUME_SPIKE',
      'NEW_20_DAY_HIGH',
    ]);
    expect(body.stocks[2]).toMatchObject({ status: 'NOT_ENOUGH_HISTORY', message: 'Not enough history', flags: [] });
  });

  it('honours a historical date without looking ahead', async () => {
    await http().post('/watchlist').send({ symbol: 'JUMP' }).expect(201);
    const { body } = await http().get(`/brief?date=${iso(19)}`).expect(200);
    expect(body).toMatchObject({ date: iso(19), dataAsOf: iso(20) });
    expect(body.stocks[0]).toMatchObject({ status: 'NOT_ENOUGH_HISTORY', close: 100 });
  });

  it.each(['17-12-2026', '2026-13-01', '2026-02-30', 'abc', ''])('rejects the date "%s" with 400', async (date) => {
    await http().get('/brief').query({ date }).expect(400);
  });

  it('rejects a repeated date parameter with 400', async () => {
    await http().get(`/brief?date=${iso(1)}&date=${iso(2)}`).expect(400);
  });

  it('returns 404 for a date with no data', async () => {
    await http().get('/brief?date=2030-01-01').expect(404);
  });

  it('lists trading dates, newest first', async () => {
    const { body } = await http().get('/brief/dates').expect(200);
    expect(body.dates).toHaveLength(21);
    expect(body.dates[0]).toBe(iso(20));
  });

  it('only grants CORS to configured origins', async () => {
    const allowed = await http().get('/instruments').set('Origin', 'http://allowed.example');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://allowed.example');
    const denied = await http().get('/instruments').set('Origin', 'http://evil.example');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('hides database errors behind a consistent response', async () => {
    jest.spyOn(prisma.instrument, 'findMany').mockRejectedValueOnce(new Error('secret connection string'));
    const { body } = await http().get('/instruments').expect(500);
    expect(body).toEqual({
      statusCode: 500,
      error: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    });
  });
});
