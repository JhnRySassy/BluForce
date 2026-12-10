import type { NextFunction, Request, Response } from "express";
import { ZodError, type ZodType, type z } from "zod";
import { InvalidTransitionError } from "@bluforce/shared";
import { AppError, ValidationError } from "../../core/errors";
import type { Logger } from "../../core/logger";

/** Parse and validate input with a Zod schema; failures become 400 validation_error. */
export function parse<S extends ZodType>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success)
    throw new ValidationError(
      "Some fields need attention.",
      r.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    );
  return r.data;
}

export function errorHandler(log: Logger) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      if (err.status >= 500) log.error({ err, path: req.path }, err.message);
      return res
        .status(err.status)
        .json({
          error: { code: err.code, message: err.message, details: err.details },
        });
    }
    if (err instanceof InvalidTransitionError)
      return res
        .status(422)
        .json({ error: { code: "invalid_transition", message: err.message } });
    if (err instanceof ZodError)
      return res
        .status(400)
        .json({
          error: {
            code: "validation_error",
            message: "Invalid request.",
            details: err.issues,
          },
        });
    if (
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err as { type: string }).type === "entity.parse.failed"
    )
      return res
        .status(400)
        .json({ error: { code: "bad_json", message: "Malformed JSON." } });
    log.error({ err, path: req.path, method: req.method }, "unhandled error");
    return res
      .status(500)
      .json({
        error: {
          code: "internal_error",
          message: "Something went wrong. Please try again.",
        },
      });
  };
}

export function notFound(_req: Request, res: Response) {
  res
    .status(404)
    .json({ error: { code: "not_found", message: "Route not found." } });
}

/** Typed access to a route parameter. */
export function param(req: Request, key: string): string {
  const v = (req.params as Record<string, unknown>)[key];
  if (typeof v !== "string" || !v) throw new ValidationError(`Missing ${key}.`);
  return v;
}
