import { Injectable, NotFoundException } from '@nestjs/common';
import { BriefStock, presentStock } from './brief.presenter';
import { BriefRepository } from './brief.repository';
import { computeStockFacts } from './engine/brief-engine';
import { compareBriefCards } from './engine/ordering';

export interface Brief {
  date: string;
  /** Latest date in the imported dataset. */
  dataAsOf: string;
  stocks: BriefStock[];
}

@Injectable()
export class BriefService {
  constructor(private readonly repository: BriefRepository) {}

  async getBrief(requestedDate?: string): Promise<Brief> {
    const latest = await this.repository.findLatestDate();
    if (!latest) {
      throw new NotFoundException('No market data has been imported yet.');
    }
    const date = requestedDate ?? latest;
    if (requestedDate && !(await this.repository.hasDataOn(requestedDate))) {
      throw new NotFoundException(`No market data is available for ${requestedDate}.`);
    }

    const watched = await this.repository.findWatchedStocks(date);
    const stocks = watched
      .map((stock) => ({ ...stock, ...computeStockFacts(stock.history, date) }))
      .sort(compareBriefCards) // sort on exact values, before rounding
      .map((stock) => presentStock(stock, stock));

    return { date, dataAsOf: latest, stocks };
  }

  async getTradingDates(): Promise<{ dates: string[] }> {
    return { dates: await this.repository.findTradingDates() };
  }
}
