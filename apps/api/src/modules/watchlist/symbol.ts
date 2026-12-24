export const SYMBOL_PATTERN = /^[A-Z0-9&-]{1,32}$/;

export function normaliseSymbol(symbol: string): string {
  return symbol.trim().toUpperCase();
}
