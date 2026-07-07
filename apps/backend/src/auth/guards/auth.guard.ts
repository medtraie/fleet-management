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

    try {
      const systemClient = this.supabaseService.getSystemClient();
      
      // Valider le jeton avec Supabase Auth
      const { data: { user }, error } = await systemClient.auth.getUser(token);
      if (error || !user) {
        throw new UnauthorizedException('Jeton d authentification invalide ou expiré.');
      }

      // Charger le profil de l'utilisateur pour obtenir le rôle et le tenant_id
      const { data: profile, error: profileError } = await systemClient
        .from('profiles')
        .select('tenant_id, role, first_name, last_name')
        .eq('id', user.id)
        .single();

      if (profileError || !profile) {
        throw new UnauthorizedException('Profil utilisateur introuvable ou non configuré.');
      }

      // Attacher les informations à la requête
      request.user = {
        id: user.id,
        email: user.email,
        tenant_id: profile.tenant_id,
        role: profile.role,
        first_name: profile.first_name,
        last_name: profile.last_name,
      };
      
      // Stocker le token brut pour réutilisation (ex: initialisation du client supabase par requête)
      request.token = token;
      request.tenantId = profile.tenant_id;

      return true;
    } catch (e) {
      throw new UnauthorizedException('Échec de la validation de session.');
    }
  }

  private extractTokenFromHeader(request: any): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
