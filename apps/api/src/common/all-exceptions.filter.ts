import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';

/** Every error response has this shape. */
export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }
    response.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const payload = exception.getResponse();
      const message =
        typeof payload === 'string' ? payload : (payload as { message?: string | string[] }).message;
      return build(status, Array.isArray(message) ? message.join('; ') : (message ?? exception.message));
    }
    // Database details are logged above but never sent to the client.
    if (isDatabaseUnavailable(exception)) {
      return build(HttpStatus.SERVICE_UNAVAILABLE, 'The database is currently unavailable.');
    }
    return build(HttpStatus.INTERNAL_SERVER_ERROR, 'An unexpected error occurred.');
  }
}

function build(statusCode: number, message: string): ErrorBody {
  return { statusCode, error: HttpStatus[statusCode] ?? 'ERROR', message };
}

function isDatabaseUnavailable(exception: unknown): boolean {
  if (exception instanceof Prisma.PrismaClientInitializationError) return true;
  // P1xxx are connection errors; P2024 is a connection pool timeout.
  return exception instanceof Prisma.PrismaClientKnownRequestError && /^(P1|P2024)/.test(exception.code);
}
