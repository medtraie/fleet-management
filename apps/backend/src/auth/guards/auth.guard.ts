import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly supabaseService: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      throw new UnauthorizedException('Jeton d authentification manquant.');
    }

    // ① Décoder le JWT localement pour extraire sub (userId) et exp
    let userId: string;
    let tokenExp: number;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) throw new Error('Format JWT invalide');
      const payload = JSON.parse(
        Buffer.from(parts[1], 'base64url').toString('utf-8')
      );
      if (!payload.sub) throw new Error('sub absent du JWT');
      userId = payload.sub as string;
      tokenExp = payload.exp as number;
    } catch {
      throw new UnauthorizedException('Token JWT malformé ou invalide.');
    }

    // ② Vérifier que le token n'est pas expiré
    const nowInSeconds = Math.floor(Date.now() / 1000);
    if (tokenExp && tokenExp < nowInSeconds) {
      throw new UnauthorizedException('Token expiré. Veuillez vous reconnecter.');
    }

    try {
      const systemClient = this.supabaseService.getSystemClient();
      // ③ Charger le profil depuis la DB (service_role bypasse toute RLS)
      const { data: profile, error: profileError } = await systemClient
        .from('profiles')
        .select('tenant_id, role, first_name, last_name')
        .eq('id', userId)
        .maybeSingle();

      if (profileError) {
        throw new UnauthorizedException(`Erreur profil : ${profileError.message}`);
      }
      if (!profile) {
        throw new UnauthorizedException('Profil utilisateur introuvable ou non configuré.');
      }

      // ④ Injecter l'identité dans la requête pour les contrôleurs
      request.user = {
        id: userId,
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
      throw new UnauthorizedException('Échec de la validation de session : ' + (e?.message || 'erreur inconnue'));
    }
  }

  private extractTokenFromHeader(request: any): string | undefined {
    const authHeader: string = request.headers.authorization || '';
    const [type, token] = authHeader.split(' ');
    return type === 'Bearer' ? token : undefined;
  }
}
