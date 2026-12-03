const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const TOKEN_KEY = "groceriq_token";

// Browser storage can throw (private windows, blocked cookies), so we guard every access
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};

export type FieldError = { field: string; message: string };

export class ApiError extends Error {
  status: number;
  details?: FieldError[];

  constructor(status: number, message: string, details?: FieldError[]) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

type RequestOptions = { method?: string; body?: unknown };

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = tokenStore.get();
  const hasBody = options.body !== undefined;

  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: options.method ?? "GET",
      headers: {
        ...(hasBody && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
      body: hasBody ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Could not reach the server");
  }

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    // A rejected token means the session is over: tell the rest of the app
    if (res.status === 401 && token) {
      tokenStore.clear();
      window.dispatchEvent(new Event("auth:expired"));
    }
    throw new ApiError(res.status, data?.error ?? "Request failed", data?.details);
  }

  return data as T;
}

// Turn any error into a message a user can read
export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.details?.length) {
      return err.details.map((d) => `${d.field}: ${d.message}`).join(". ");
    }
    return err.message;
  }
  return "Something went wrong";
}







// Wakes the free-tier server (and database) while the visitor is still reading the landing page
export function warmUpServer() {
  fetch(`${API_URL}/api/health`).catch(() => {
    /* best effort, so ignore failures */
  });
}