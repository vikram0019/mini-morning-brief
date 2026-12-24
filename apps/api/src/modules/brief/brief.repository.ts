import { Injectable } from '@nestjs/common';
import { Decimal } from 'decimal.js';
import { fromIsoDate, toIsoDate } from '../../common/iso-date';
import { PrismaService } from '../../database/prisma.service';
import { REQUIRED_SESSIONS } from './engine/brief-engine';
import { PriceBar } from './engine/types';

export interface WatchedStock {
  symbol: string;
  name: string;
  sector: string;
  history: PriceBar[];
}

/** All SQL access for the brief; the engine itself never touches the database. */
@Injectable()
export class BriefRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findTradingDates(): Promise<string[]> {
    const rows = await this.prisma.stockPrice.findMany({
      distinct: ['date'],
      select: { date: true },
      orderBy: { date: 'desc' },
    });
    return rows.map((row) => toIsoDate(row.date));
  }

  async findLatestDate(): Promise<string | null> {
    const { _max } = await this.prisma.stockPrice.aggregate({ _max: { date: true } });
    return _max.date ? toIsoDate(_max.date) : null;
  }

  async hasDataOn(date: string): Promise<boolean> {
    const row = await this.prisma.stockPrice.findFirst({
      where: { date: fromIsoDate(date) },
      select: { id: true },
    });
    return row !== null;
  }

  /** Each watched stock with its last 21 sessions on or before the brief date. */
  async findWatchedStocks(briefDate: string): Promise<WatchedStock[]> {
    const entries = await this.prisma.watchlistEntry.findMany({
      include: {
        instrument: {
          include: {
            prices: {
              where: { date: { lte: fromIsoDate(briefDate) } },
              orderBy: { date: 'desc' },
              take: REQUIRED_SESSIONS,
            },
          },
        },
      },
    });

    return entries.map(({ instrument }) => ({
      symbol: instrument.symbol,
      name: instrument.name,
      sector: instrument.sector,
      history: instrument.prices.map((price) => ({
        date: toIsoDate(price.date),
        close: new Decimal(price.close.toString()),
        volume: new Decimal(price.volume.toString()),
      })),
    }));
  }
}
