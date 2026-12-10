import type { ApiError } from "@bluforce/shared";
import { supabase } from "./supabase";

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

/** Thin typed REST client that attaches the current Supabase access token. */
export class ApiClient {
  constructor(private readonly baseUrl: string) {}

  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, string | number | boolean | undefined>,
  ): Promise<T> {
    const { data } = await supabase.auth.getSession();
    const qs = query
      ? "?" +
        new URLSearchParams(
          Object.entries(query)
            .filter(([, v]) => v !== undefined && v !== "")
            .map(([k, v]) => [k, String(v)]),
        ).toString()
      : "";
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/v1${path}${qs}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          ...(data.session
            ? { Authorization: `Bearer ${data.session.access_token}` }
            : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiRequestError(0, "network", "Can’t reach the API.");
    }
    if (
      res.status === 204 ||
      (res.status === 202 && res.headers.get("content-length") === "0")
    )
      return undefined as T;
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = (json as ApiError).error ?? {
        code: "http_error",
        message: res.statusText,
      };
      throw new ApiRequestError(res.status, e.code, e.message, e.details);
    }
    return json as T;
  }
  get<T>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>,
  ) {
    return this.request<T>("GET", path, undefined, query);
  }
  post<T>(path: string, body?: unknown) {
    return this.request<T>("POST", path, body ?? {});
  }
  patch<T>(path: string, body: unknown) {
    return this.request<T>("PATCH", path, body);
  }
  put<T>(path: string, body: unknown) {
    return this.request<T>("PUT", path, body);
  }
  delete<T>(path: string) {
    return this.request<T>("DELETE", path);
  }
}

export const api = new ApiClient(
  (import.meta.env.VITE_API_URL as string) ?? "http://localhost:4000",
);
