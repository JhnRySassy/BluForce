import type { NextFunction, Request, Response } from "express";
import { roleCan, type AdminRole, type Permission } from "@bluforce/shared";
import type { AuthContext, TokenVerifier } from "../../auth/TokenVerifier";
import {
  ForbiddenError,
  MfaRequiredError,
  UnauthorizedError,
} from "../../core/errors";
import type { IProfileRepository } from "../../repositories/interfaces";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
      adminRole?: AdminRole;
    }
  }
}

export function authenticate(
  verifier: TokenVerifier,
  profiles: IProfileRepository,
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) throw new UnauthorizedError("Sign in to continue.");
    req.auth = await verifier.verify(token);
    const profile = await profiles.findById(req.auth.userId);
    if (profile?.status === "deactivated")
      throw new ForbiddenError("This account is deactivated. Contact support.");
    next();
  };
}

/** Admin area: must be a team member and, in production, have passed MFA in this session (aal2). */
export function requireAdmin(
  profiles: IProfileRepository,
  requireMfa: boolean,
) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const auth = req.auth;
    if (!auth) throw new UnauthorizedError("Sign in to continue.");
    const member = await profiles.findAdminMember(auth.userId);
    if (!member)
      throw new ForbiddenError("You don’t have access to the admin dashboard.");
    if (requireMfa && auth.aal !== "aal2")
      throw new MfaRequiredError(
        "Verify with your authenticator app to continue.",
      );
    req.adminRole = member.role;
    next();
  };
}

export function can(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.adminRole || !roleCan(req.adminRole, permission))
      throw new ForbiddenError("Your role can’t do that.");
    next();
  };
}

export const sessionOf = (req: Request): string | null =>
  req.auth?.sessionId ?? null;

export const uid = (req: Request): string => {
  if (!req.auth) throw new UnauthorizedError("Sign in to continue.");
  return req.auth.userId;
};
