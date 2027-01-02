/** Round axis steps from zero up past the largest value. Counts never get a fraction. */
export function axisTicks(largest: number, whole: boolean): number[] {
  if (!(largest > 0)) return [0, 1];
  const rough = largest / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 5, 10].map(n => n * power).find(n => n >= rough)!;
  if (whole) step = Math.max(1, Math.round(step));
  const ticks = [0];
  for (let i = 1; ticks[ticks.length - 1]! < largest; i++) ticks.push(Number((i * step).toPrecision(12)));
  return ticks;
}

/** Which days get a name on the axis: spread evenly, with the last one always named. */
export function labelledDays(total: number, room: number): number[] {
  const wanted = Math.max(1, Math.min(total, room));
  const every = Math.ceil(total / wanted);
  const picked: number[] = [];
  for (let i = total - 1; i >= 0; i -= every) picked.unshift(i);
  return picked;
}
