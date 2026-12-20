/**
 * The client-side safety net for "Next on stage": a built page can be days old (the nightly rebuild
 * may not have run), so on load the browser drops concerts whose day has passed. This is the pure
 * core; app.ts applies it to the rendered rows. `today` is the Amsterdam calendar day (amsterdamDay).
 */
export function staleConcerts<T extends { date: string }>(items: T[], today: string): T[] {
  return items.filter((c) => !!c.date && c.date < today);
}
