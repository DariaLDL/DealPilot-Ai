import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

const cookieName = "dealpilot_workspace";
const workspaceIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const dealpilotWorkspace: RequestHandler = (req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  if (typeof res.locals.workspaceId === 'string' && workspaceIdPattern.test(res.locals.workspaceId)) {
    next();
    return;
  }
  const signedId = req.signedCookies?.[cookieName];
  const workspaceId =
    typeof signedId === "string" && workspaceIdPattern.test(signedId)
      ? signedId
      : randomUUID();

  if (workspaceId !== signedId) {
    res.cookie(cookieName, workspaceId, {
      httpOnly: true,
      signed: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 180 * 24 * 60 * 60 * 1000,
      path: "/api",
    });
  }

  res.locals.workspaceId = workspaceId;
  next();
};
