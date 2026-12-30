import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { PublicUser, Role } from '../shared/types';
import { AppError } from './errors';
import { hashToken } from './security/passwords';
import type { VoteStore } from './store';

export const SESSION_COOKIE = 'vote_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface SessionUserRow {
  id: number;
  username: string;
  name: string;
  department: string;
  role: Role;
}

export function toPublicUser(row: SessionUserRow): PublicUser {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    department: row.department,
    role: row.role,
  };
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator <= 0) continue;
    const key = item.slice(0, separator).trim();
    const value = item.slice(separator + 1).trim();
    try {
      result[key] = decodeURIComponent(value);
    } catch {
      result[key] = value;
    }
  }
  return result;
}

export function getSessionToken(req: Request): string | undefined {
  return parseCookies(req.headers.cookie)[SESSION_COOKIE];
}

export function setSessionCookie(res: Response, token: string, secure: boolean): void {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
  });
}

export function createAttachUser(store: VoteStore): RequestHandler {
  return (req, _res, next) => {
    const token = getSessionToken(req);
    if (!token) {
      next();
      return;
    }
    store.findSessionUser(hashToken(token), Date.now())
      .then((user) => {
        if (user) req.authUser = user;
        next();
      })
      .catch(next);
  };
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(new AppError(401, 'UNAUTHORIZED', '请先登录后再投票'));
    return;
  }
  next();
}

export function requireBoss(req: Request, _res: Response, next: NextFunction): void {
  if (!req.authUser) {
    next(new AppError(401, 'UNAUTHORIZED', '请先登录后再操作'));
    return;
  }
  if (req.authUser.role !== 'BOSS') {
    next(new AppError(403, 'FORBIDDEN', '只有老板账号可以使用这个活动开关'));
    return;
  }
  next();
}
