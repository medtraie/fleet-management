import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { LoginInput, RegisterTenant } from '@fleet/shared';

@Injectable()
export class AuthService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async login(loginInput: LoginInput) {
    const authClient = this.supabaseService.getClientForUser('');
    const { data, error } = await authClient.auth.signInWithPassword({
      email: loginInput.email,
      password: loginInput.password,
    });

    if (error || !data.session) {
      throw new UnauthorizedException(error?.message || 'Identifiants invalides.');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
      user: {
        id: data.user.id,
        email: data.user.email,
      },
    };
  }

  async refresh(refreshToken: string) {
    const authClient = this.supabaseService.getClientForUser('');
    const { data, error } = await authClient.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.session) {
      throw new UnauthorizedException(error?.message || 'Session de rafraîchissement expirée ou invalide.');
    }

    return {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at,
    };
  }

  async logout(accessToken: string) {
    const client = this.supabaseService.getClientForUser(accessToken);
    const { error } = await client.auth.signOut();
    if (error) {
      throw new BadRequestException(error.message);
    }
    return { message: 'Déconnexion réussie.' };
  }

  /**
   * Enregistre une nouvelle entreprise (Tenant) et crée son compte administrateur associé.
   */
  async registerTenant(dto: RegisterTenant) {
    const systemClient = this.supabaseService.getSystemClient();

    // 1. Vérifier si le sous-domaine existe déjà
    const { data: existingTenant } = await systemClient
      .from('tenants')
      .select('id')
      .eq('subdomain', dto.subdomain.toLowerCase())
      .maybeSingle();

    if (existingTenant) {
      throw new BadRequestException('Ce sous-domaine est déjà enregistré ou réservé.');
    }

    // 2. Créer l'entreprise (Tenant)
    const { data: tenant, error: tenantError } = await systemClient
      .from('tenants')
      .insert({
        name: dto.companyName,
        subdomain: dto.subdomain.toLowerCase(),
        subscription_status: 'trial'
      })
      .select()
      .single();

    if (tenantError || !tenant) {
      throw new BadRequestException(`Impossible d enregistrer l entreprise : ${tenantError?.message}`);
    }

    // 3. Créer l'utilisateur dans Supabase Auth avec les claims personnalisés dans metadata
    const { data: authData, error: authError } = await systemClient.auth.admin.createUser({
      email: dto.adminEmail,
      password: dto.adminPassword,
      email_confirm: true,  // ← Auto-confirme l'email (pas besoin de cliquer sur le lien)
      user_metadata: {
        tenant_id: tenant.id,
        role: 'tenant_admin'
      }
    });

    if (authError || !authData.user) {
      // Nettoyage en cas d'erreur de création d'utilisateur : supprimer le tenant créé
      await systemClient.from('tenants').delete().eq('id', tenant.id);
      throw new BadRequestException(`Impossible de créer le compte administrateur : ${authError?.message}`);
    }

    // 4. Créer le profil public correspondant
    const { error: profileError } = await systemClient
      .from('profiles')
      .insert({
        id: authData.user.id,
        tenant_id: tenant.id,
        first_name: dto.firstName,
        last_name: dto.lastName,
        role: 'tenant_admin'
      });

    if (profileError) {
      // Nettoyage complet
      await systemClient.auth.admin.deleteUser(authData.user.id);
      await systemClient.from('tenants').delete().eq('id', tenant.id);
      throw new BadRequestException(`Échec de configuration du profil utilisateur : ${profileError.message}`);
    }

    return {
      message: 'Entreprise et compte administrateur configurés avec succès.',
      tenantId: tenant.id,
      userId: authData.user.id
    };
  }
}
