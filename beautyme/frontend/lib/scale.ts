/** The smallest round number that covers `value` and whose half is whole. */
export function niceMax(value: number): number {
  if (value <= 2) return 2;
  const unit = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 4, 5, 6, 8, 10].find((s) => s * unit >= value) ?? 10;
  const top = step * unit;
  return top % 2 === 0 ? top : top + 1;
}

/** 12.5% as "12.5%". A share of nothing is unknown, not zero. */
export const share = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);
