import path from 'node:path';
import type { NextConfig } from 'next';

// Fail the Vercel build rather than ship a site that calls localhost.
if (process.env.VERCEL && !process.env.NEXT_PUBLIC_API_URL) {
  throw new Error('NEXT_PUBLIC_API_URL must be set in the Vercel project settings.');
}

const config: NextConfig = {
  // npm workspaces hoist dependencies to the repository root.
  turbopack: { root: path.join(__dirname, '../..') },
  poweredByHeader: false,
};

export default config;
