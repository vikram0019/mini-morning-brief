export interface Env {
  port: number;
  corsOrigins: string[];
  isProduction: boolean;
}

/** Fails fast at start-up, so a misconfigured deployment never half-works. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const isProduction = source.NODE_ENV === 'production';

  if (!source.DATABASE_URL) {
    throw new Error('Missing required environment variable DATABASE_URL');
  }
  if (isProduction && !source.CORS_ORIGINS) {
    throw new Error('Missing required environment variable CORS_ORIGINS (required in production)');
  }

  const port = Number(source.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a number between 1 and 65535, got "${source.PORT}"`);
  }

  const corsOrigins = (source.CORS_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return { port, corsOrigins, isProduction };
}
