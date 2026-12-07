/**
 * Money helpers. Amounts are handled as integer santim (1 ETB = 100 santim)
 * in calculations to avoid floating-point drift, and as "123.45" strings at
 * the database / provider boundary.
 */

export function toSantim(etb: string | number): number {
  const n = typeof etb === "number" ? etb : Number.parseFloat(etb);
  if (!Number.isFinite(n)) throw new Error(`Invalid money amount: ${etb}`);
  return Math.round(n * 100);
}

export function fromSantim(santim: number): string {
  return (santim / 100).toFixed(2);
}

export function formatEtb(etb: string | number): string {
  const n = typeof etb === "number" ? etb : Number.parseFloat(etb);
  return `ETB ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
