import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../database/database.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException("Jeton d'authentification manquant.");
    }

    let payload: any;
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret:
          this.configService.get<string>('JWT_SECRET') ||
          'motwakilin-contabo-super-secret-jwt-key-change-in-prod',
      });
    } catch (err: any) {
      if (err?.name === 'TokenExpiredError') {
        throw new UnauthorizedException('Token expiré. Veuillez vous reconnecter.');
      }
      throw new UnauthorizedException('Token JWT malformé ou invalide.');
    }

    const userId = payload?.sub;
    if (!userId) {
      throw new UnauthorizedException('Token JWT invalide (sub manquant).');
    }

    try {
      const profile = await this.db.queryOne<{
        tenant_id: string;
        role: string;
        first_name: string | null;
        last_name: string | null;
      }>(
        `SELECT p.tenant_id, p.role, p.first_name, p.last_name
         FROM public.profiles p
         JOIN public.users u ON u.id = p.id
         WHERE p.id = $1 AND p.deleted_at IS NULL AND u.is_active = true
         LIMIT 1`,
        [userId],
      );

      if (!profile) {
        throw new UnauthorizedException(
          'Profil utilisateur introuvable ou désactivé.',
        );
      }

      request.user = {
        id: userId,
        email: payload.email,
        tenant_id: profile.tenant_id,
        role: profile.role,
        first_name: profile.first_name,
        last_name: profile.last_name,
      };
      request.token = token;
      request.tenantId = profile.tenant_id;

      return true;
    } catch (e: any) {
      if (e instanceof UnauthorizedException) throw e;
      throw new UnauthorizedException(
        'Échec de la validation de session : ' + (e?.message || 'erreur inconnue'),
      );
    }
  }

  private extractTokenFromHeader(request: any): string | undefined {
    const authHeader: string = request.headers.authorization || '';
    const [type, token] = authHeader.split(' ');
    return type === 'Bearer' ? token : undefined;
  }
}
