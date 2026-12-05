/** POST that returns the JSON body even on a 4xx, so the server's friendly error can be shown. */
export const send = async <T>(path: string, body: unknown): Promise<T | null> => {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return (await res.json()) as T;
  } catch {
    return null;
  }
};
