import { Controller, Get } from '@nestjs/common';
import { InstrumentDto, InstrumentsService } from './instruments.service';

@Controller('instruments')
export class InstrumentsController {
  constructor(private readonly instruments: InstrumentsService) {}

  @Get()
  async list(): Promise<{ instruments: InstrumentDto[] }> {
    return { instruments: await this.instruments.findAll() };
  }
}
