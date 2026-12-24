import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface InstrumentDto {
  symbol: string;
  name: string;
  sector: string;
}

@Injectable()
export class InstrumentsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<InstrumentDto[]> {
    return this.prisma.instrument.findMany({
      select: { symbol: true, name: true, sector: true },
      orderBy: { symbol: 'asc' },
    });
  }
}
