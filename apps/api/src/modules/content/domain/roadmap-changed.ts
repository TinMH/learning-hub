/**
 * `summary.roadmapChanged` of a content version (learning-hub#187): does the learning map
 * at this commit differ from the one live now? Postgres JSONB stores object keys in its own
 * order, so both sides are compared with their keys sorted. Arrays keep their order: moving
 * a node or a lane is a change.
 */
export function roadmapChanged(next: unknown, live: unknown): boolean {
  return canonical(next ?? null) !== canonical(live ?? null);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}
