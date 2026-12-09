import type { ApiError } from "@bluforce/shared";
import { env } from "./env";
import { supabase } from "./supabase";

export class ApiRequestError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly details?: unknown) { super(message); }
}

type Query = Record<string, string | number | boolean | undefined>;

/** Typed REST client for the BLUFORCE API; attaches the Supabase access token. */
export class ApiClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 20_000) {}

  async request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
    const { data } = await supabase.auth.getSession();
    const qs = query ? "?" + new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => [k, String(v)])).toString() : "";
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}/v1${path}${qs}`, {
        method, signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json", ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      const json = text ? JSON.parse(text) : undefined;
      if (!res.ok) {
        const e = (json as ApiError | undefined)?.error ?? { code: "http_error", message: `Request failed (${res.status})` };
        throw new ApiRequestError(res.status, e.code, e.message, e.details);
      }
      return json as T;
    } catch (e) {
      if (e instanceof ApiRequestError) throw e;
      if ((e as Error).name === "AbortError") throw new ApiRequestError(0, "timeout", "The connection is slow. Please try again.");
      throw new ApiRequestError(0, "network", "Can’t reach BLUFORCE. Check your connection.");
    } finally { clearTimeout(t); }
  }
  get<T>(path: string, query?: Query) { return this.request<T>("GET", path, undefined, query); }
  post<T>(path: string, body?: unknown) { return this.request<T>("POST", path, body ?? {}); }
  patch<T>(path: string, body: unknown) { return this.request<T>("PATCH", path, body); }
  put<T>(path: string, body: unknown) { return this.request<T>("PUT", path, body); }
  delete<T>(path: string) { return this.request<T>("DELETE", path); }
}

export const api = new ApiClient(env.apiUrl);
export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
