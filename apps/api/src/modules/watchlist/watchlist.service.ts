import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

export interface WatchlistItem {
  symbol: string;
  name: string;
  sector: string;
  addedAt: string;
}

@Injectable()
export class WatchlistService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<WatchlistItem[]> {
    const entries = await this.prisma.watchlistEntry.findMany({
      include: { instrument: true },
      orderBy: { instrument: { symbol: 'asc' } },
    });
    return entries.map(({ instrument, createdAt }) => ({
      symbol: instrument.symbol,
      name: instrument.name,
      sector: instrument.sector,
      addedAt: createdAt.toISOString(),
    }));
  }

  async add(symbol: string): Promise<WatchlistItem> {
    const instrument = await this.prisma.instrument.findUnique({ where: { symbol } });
    if (!instrument) {
      throw new NotFoundException(`Unknown stock symbol "${symbol}".`);
    }
    try {
      const entry = await this.prisma.watchlistEntry.create({ data: { instrumentId: instrument.id } });
      return {
        symbol: instrument.symbol,
        name: instrument.name,
        sector: instrument.sector,
        addedAt: entry.createdAt.toISOString(),
      };
    } catch (error) {
      // The unique constraint, not a prior read, guards against duplicates (safe under concurrency).
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`${symbol} is already in your watchlist.`);
      }
      throw error;
    }
  }

  async remove(symbol: string): Promise<void> {
    const { count } = await this.prisma.watchlistEntry.deleteMany({ where: { instrument: { symbol } } });
    if (count === 0) {
      throw new NotFoundException(`${symbol} is not in your watchlist.`);
    }
  }
}
