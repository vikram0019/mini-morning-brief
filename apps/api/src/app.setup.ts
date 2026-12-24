import { INestApplication, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './common/all-exceptions.filter';

/** Shared by main.ts and the integration tests so both run the same pipeline. */
export function configureApp(app: INestApplication, corsOrigins: string[]): void {
  app.enableCors({ origin: corsOrigins, methods: ['GET', 'POST', 'DELETE'] });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();
}
