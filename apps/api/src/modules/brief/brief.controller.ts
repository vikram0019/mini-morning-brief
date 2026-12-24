import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { isIsoDate } from '../../common/iso-date';
import { Brief, BriefService } from './brief.service';

@Controller('brief')
export class BriefController {
  constructor(private readonly brief: BriefService) {}

  @Get()
  get(@Query('date') date?: unknown): Promise<Brief> {
    if (date !== undefined && (typeof date !== 'string' || !isIsoDate(date))) {
      throw new BadRequestException('date must be a valid calendar date in YYYY-MM-DD format.');
    }
    return this.brief.getBrief(date);
  }

  @Get('dates')
  dates(): Promise<{ dates: string[] }> {
    return this.brief.getTradingDates();
  }
}
