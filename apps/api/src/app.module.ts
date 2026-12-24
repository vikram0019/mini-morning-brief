import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { BriefModule } from './modules/brief/brief.module';
import { HealthController } from './modules/health/health.controller';
import { RootController } from './modules/health/root.controller';
import { InstrumentsModule } from './modules/instruments/instruments.module';
import { WatchlistModule } from './modules/watchlist/watchlist.module';

@Module({
  imports: [DatabaseModule, InstrumentsModule, WatchlistModule, BriefModule],
  controllers: [RootController, HealthController],
})
export class AppModule {}
