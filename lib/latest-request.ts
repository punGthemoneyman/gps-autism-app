/** Discard responses from a search after its inputs or a newer request change. */
export function createLatestRequest() {
  let generation = 0;
  return {
    start() { const request = ++generation; return () => request === generation; },
    invalidate() { generation++; },
  };
}
