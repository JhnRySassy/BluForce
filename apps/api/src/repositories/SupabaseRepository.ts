import type { PostgrestError } from "@supabase/supabase-js";
import { ExternalServiceError } from "../core/errors";
import type { Db } from "../infra/supabase";
import type { PageQuery } from "../domain/records";

type Row = Record<string, any>;
const camel = (s: string) =>
  s.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/** Maps top-level snake_case columns to camelCase fields (jsonb values are kept as-is). */
export function toCamel<T>(row: Row | null | undefined): T {
  if (!row) return row as T;
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) out[camel(k)] = v;
  return out as T;
}
export function toSnake(obj: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(obj))
    if (v !== undefined) out[snake(k)] = v;
  return out;
}

/** Base class for Supabase-backed repositories: shared error handling and paging (Template Method helpers). */
export abstract class SupabaseRepository {
  constructor(protected readonly db: Db) {}

  protected unwrap<T>(
    res: { data: T | null; error: PostgrestError | null },
    context: string,
  ): T {
    if (res.error)
      throw new ExternalServiceError(`Database error while ${context}.`, {
        code: res.error.code,
        message: res.error.message,
      });
    return res.data as T;
  }
  protected maybe<T>(
    res: { data: T | null; error: PostgrestError | null },
    context: string,
  ): T | null {
    if (res.error && res.error.code !== "PGRST116")
      return this.unwrap(res, context);
    return res.data ?? null;
  }
  protected range(q: PageQuery): [number, number] {
    const from = (q.page - 1) * q.pageSize;
    return [from, from + q.pageSize - 1];
  }
  protected many<T>(rows: Row[] | null): T[] {
    return (rows ?? []).map((r) => toCamel<T>(r));
  }
}
