/** Formats simulation seconds as mm:ss. */
export function clock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const mm = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

/** Flight level label, e.g. 35000 -> "FL350". */
export function flightLevel(altitudeFt: number): string {
  return `FL${Math.round(altitudeFt / 100)}`;
}
