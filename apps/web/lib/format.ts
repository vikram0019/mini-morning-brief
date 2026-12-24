const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

export const DASH = '—';

export function formatPrice(value: number | null): string {
  return value === null ? DASH : rupees.format(value);
}

export function formatPercent(value: number | null): string {
  if (value === null) return DASH;
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export function formatRatio(value: number | null): string {
  return value === null ? DASH : `${value.toFixed(2)}×`;
}

export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}
