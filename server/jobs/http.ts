/** GET with a timeout and backoff for rate limits and server errors. */
export class SourceError extends Error {
  constructor(
    message: string,
    readonly status?: number
  ) {
    super(message);
  }
}

export type FetchDeps = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export const fetchJson = (url: string, init: RequestInit = {}, deps: FetchDeps = {}): Promise<unknown> =>
  request(url, init, deps, response => response.json());

export const fetchText = (url: string, deps: FetchDeps = {}): Promise<string> =>
  request(url, {}, deps, response => response.text());

async function request<T>(url: string, init: RequestInit, deps: FetchDeps, read: (response: Response) => Promise<T>): Promise<T> {
  const doFetch = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? wait;
  let last: SourceError = new SourceError("Request failed");

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(attempt * 2000);
    try {
      const response = await doFetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
      if (response.ok) return await read(response);
      last = new SourceError(`Source answered ${response.status}`, response.status);
      // Other 4xx answers will not change on a retry.
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      last = new SourceError(error instanceof Error ? error.message : String(error));
    }
  }
  throw last;
}
