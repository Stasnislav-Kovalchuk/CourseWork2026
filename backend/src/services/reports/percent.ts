/** Відсоток part від whole з одним знаком після коми. */
export const pct = (part: number, whole: number): number =>
  whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10;
