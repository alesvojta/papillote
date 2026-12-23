/** A whole number within bounds, whatever the file contained. */
export function int(value: unknown, fallback: number, max = 1e9, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback
}
