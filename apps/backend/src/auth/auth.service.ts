import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { LoginInput } from '@fleet/shared';

@Injectable()
export class AuthService {
  constructor(private readonly supabaseService: SupabaseService) {}

  async login(loginInput: LoginInput) {
    const { data, error } = await this.supabaseService.getSystemClient().auth.signInWithPassword({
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
    const { data, error } = await this.supabaseService.getSystemClient().auth.refreshSession({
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
}
