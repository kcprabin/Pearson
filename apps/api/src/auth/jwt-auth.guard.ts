import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import jsonwebtoken from 'jsonwebtoken';

export interface AuthenticatedTenant {
  id: number;
  restaurantId: number;
  botId: string;
  username: string;
  thread_id: string;
  restaurantName: string;
  ownerName: string;
}

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedTenant;
};

export function extractJwtFromRequest(req: Request): string | undefined {
  const cookieToken = req.cookies?.access_token as string | undefined;
  if (cookieToken) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  const queryToken = req.query?.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }

  return undefined;
}

export function verifyTenantJwt(token: string): AuthenticatedTenant {
  const decoded = jsonwebtoken.verify(
    token,
    process.env.JWT_SECRET ?? 'default_secret',
  ) as Partial<AuthenticatedTenant>;

  const restaurantId = Number(decoded.restaurantId ?? decoded.id);
  if (!Number.isInteger(restaurantId) || restaurantId <= 0) {
    throw new UnauthorizedException('Invalid token payload.');
  }

  return {
    id: restaurantId,
    restaurantId,
    botId: String(decoded.botId ?? ''),
    username: String(decoded.username ?? decoded.ownerName ?? 'Admin'),
    thread_id: String(decoded.thread_id ?? ''),
    restaurantName: String(decoded.restaurantName ?? 'Pearson Restaurant'),
    ownerName: String(decoded.ownerName ?? 'Admin'),
  };
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractJwtFromRequest(req);
    if (!token) {
      throw new UnauthorizedException('No access token provided.');
    }

    try {
      req.user = verifyTenantJwt(token);
      return true;
    } catch {
      throw new UnauthorizedException('Invalid or expired token.');
    }
  }
}
