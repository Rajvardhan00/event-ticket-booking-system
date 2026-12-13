const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

/**
 * Formats integer paise from the API into an INR display string (e.g. ₹1,999.00).
 */
export function formatPaiseAsInr(paise: number): string {
  return inrFormatter.format(paise / 100);
}

/**
 * Converts a non-negative rupee amount into integer paise for API payloads.
 */
export function rupeesToPaise(rupees: string | number): number {
  const num = typeof rupees === 'number' ? rupees : Number(String(rupees).trim());
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Price in rupees must be a non-negative number');
  }
  return Math.round(num * 100);
}

/**
 * Converts integer paise to a plain rupee string for pre-filling numeric inputs.
 */
export function paiseToRupeesInput(paise: number): string {
  return (paise / 100).toFixed(2).replace(/\.00$/, '');
}
