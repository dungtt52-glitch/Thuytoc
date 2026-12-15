import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import jwt from 'jsonwebtoken';

export interface AuthUserPayload {
  sub: string;
  username: string;
  email: string;
  role: string;
}

export function getAccessSecret(): string {
  return process.env.JWT_ACCESS_SECRET || 'thuytoc-dev-access-secret-change-in-production-min-32-chars';
}

export function getRefreshSecret(): string {
  return process.env.JWT_REFRESH_SECRET || 'thuytoc-dev-refresh-secret-change-in-production-min-32-chars';
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const header = req.headers?.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_MISSING',
        message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
      });
    }
    const token = header.slice(7).trim();
    try {
      const payload = jwt.verify(token, getAccessSecret()) as AuthUserPayload;
      req.user = payload;
      return true;
    } catch {
      throw new UnauthorizedException({
        code: 'AUTH_TOKEN_INVALID',
        message: 'Token xác thực đã hết hạn. Vui lòng làm mới phiên đăng nhập.',
      });
    }
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUserPayload => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as AuthUserPayload;
  },
);
