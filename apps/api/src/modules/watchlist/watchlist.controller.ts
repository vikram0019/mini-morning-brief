import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { AddToWatchlistDto } from './add-to-watchlist.dto';
import { normaliseSymbol } from './symbol';
import { WatchlistItem, WatchlistService } from './watchlist.service';

@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  async list(): Promise<{ items: WatchlistItem[] }> {
    return { items: await this.watchlist.findAll() };
  }

  @Post()
  add(@Body() body: AddToWatchlistDto): Promise<WatchlistItem> {
    return this.watchlist.add(body.symbol);
  }

  @Delete(':symbol')
  async remove(@Param('symbol') symbol: string): Promise<{ message: string }> {
    const normalised = normaliseSymbol(symbol);
    await this.watchlist.remove(normalised);
    return { message: `${normalised} removed from your watchlist.` };
  }
}
