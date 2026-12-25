import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { DatabaseService } from '../database/database.service';
import { LoginInput, RegisterTenant } from '@fleet/shared';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, originalHash] = parts;
    const derived = scryptSync(password, salt, 64);
    const originalBuf = Buffer.from(originalHash, 'hex');
    if (derived.length !== originalBuf.length) return false;
    return timingSafeEqual(derived, originalBuf);
  }

  private async issueTokens(user: {
    id: string;
    email: string;
    tenant_id: string;
    role: string;
  }) {
    const payload = {
      sub: user.id,
      email: user.email,
      tenant_id: user.tenant_id,
      role: user.role,
      user_metadata: {
        tenant_id: user.tenant_id,
        role: user.role,
      },
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: '7d',
    });
    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, type: 'refresh' },
      { expiresIn: '30d' },
    );

    const decoded: any = this.jwtService.decode(accessToken);
    return {
      accessToken,
      refreshToken,
      expiresAt: decoded?.exp || Math.floor(Date.now() / 1000) + 7 * 86400,
    };
  }

  async login(loginInput: LoginInput) {
    const row = await this.db.queryOne<{
      id: string;
      email: string;
      password_hash: string;
      is_active: boolean;
      tenant_id: string;
      role: string;
      first_name: string | null;
      last_name: string | null;
    }>(
      `SELECT u.id, u.email, u.password_hash, u.is_active,
              p.tenant_id, p.role, p.first_name, p.last_name
       FROM public.users u
       JOIN public.profiles p ON p.id = u.id
       WHERE LOWER(u.email) = LOWER($1) AND p.deleted_at IS NULL
       LIMIT 1`,
      [loginInput.email],
    );

    if (!row || !this.verifyPassword(loginInput.password, row.password_hash)) {
      throw new UnauthorizedException('Identifiants invalides.');
    }

    if (!row.is_active) {
      throw new UnauthorizedException('Ce compte utilisateur est désactivé.');
    }

    // Automatic SaaS Expiry Suspension Check (Tenant + Parent Reseller cascade)
    try {
      const tenant = await this.db.queryOne<{
        id: string;
        billing_status: string | null;
        expires_at: string | null;
        auto_suspend: boolean | null;
        parent_tenant_id: string | null;
      }>(
        `SELECT id, billing_status, expires_at, auto_suspend, parent_tenant_id
         FROM public.tenants WHERE id = $1 LIMIT 1`,
        [row.tenant_id],
      );
      if (tenant) {
        const isExpired =
          tenant.auto_suspend !== false &&
          tenant.expires_at &&
          new Date(tenant.expires_at).getTime() < Date.now();
        if (isExpired && tenant.billing_status !== 'suspended') {
          await this.db.query(`UPDATE public.tenants SET billing_status = 'suspended' WHERE id = $1`, [tenant.id]);
        }
        if (tenant.billing_status === 'suspended' || isExpired) {
          throw new UnauthorizedException(
            'Compte suspendu automatiquement : votre abonnement / facture SFTMGPS a expiré. Veuillez contacter votre revendeur pour renouveler votre accès.',
          );
        }
        if (tenant.parent_tenant_id) {
          const parent = await this.db.queryOne<{
            id: string;
            billing_status: string | null;
            expires_at: string | null;
            auto_suspend: boolean | null;
          }>(
            `SELECT id, billing_status, expires_at, auto_suspend FROM public.tenants WHERE id = $1 LIMIT 1`,
            [tenant.parent_tenant_id],
          );
          const parentExpired =
            parent &&
            parent.auto_suspend !== false &&
            parent.expires_at &&
            new Date(parent.expires_at).getTime() < Date.now();
          if (parentExpired && parent && parent.billing_status !== 'suspended') {
            await this.db.query(`UPDATE public.tenants SET billing_status = 'suspended' WHERE id = $1`, [parent.id]);
          }
          if (parent && (parent.billing_status === 'suspended' || parentExpired)) {
            throw new UnauthorizedException(
              'Accès temporairement suspendu : le compte revendeur parent est expiré ou suspendu.',
            );
          }
        }
      }
    } catch (e: any) {
      if (e instanceof UnauthorizedException) throw e;
    }

    await this.db.query(
      `UPDATE public.users SET last_login_at = now() WHERE id = $1`,
      [row.id],
    );

    const tokens = await this.issueTokens({
      id: row.id,
      email: row.email,
      tenant_id: row.tenant_id,
      role: row.role,
    });

    return {
      ...tokens,
      user: {
        id: row.id,
        email: row.email,
        tenant_id: row.tenant_id,
        role: row.role,
        first_name: row.first_name,
        last_name: row.last_name,
      },
    };
  }

  async refresh(refreshToken: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Jeton de rafraîchissement manquant.');
    }

    let decoded: any;
    try {
      decoded = await this.jwtService.verifyAsync(refreshToken, {
        secret:
          this.configService.get<string>('JWT_SECRET') ||
          'motwakilin-contabo-super-secret-jwt-key-change-in-prod',
      });
    } catch {
      throw new UnauthorizedException(
        'Session de rafraîchissement expirée ou invalide.',
      );
    }

    if (decoded?.type !== 'refresh' || !decoded?.sub) {
      throw new UnauthorizedException('Jeton de rafraîchissement invalide.');
    }

    const row = await this.db.queryOne<{
      id: string;
      email: string;
      is_active: boolean;
      tenant_id: string;
      role: string;
    }>(
      `SELECT u.id, u.email, u.is_active, p.tenant_id, p.role
       FROM public.users u
       JOIN public.profiles p ON p.id = u.id
       WHERE u.id = $1 AND p.deleted_at IS NULL
       LIMIT 1`,
      [decoded.sub],
    );

    if (!row || !row.is_active) {
      throw new UnauthorizedException('Utilisateur introuvable ou désactivé.');
    }

    return this.issueTokens(row);
  }

  async logout(_accessToken: string) {
    return { message: 'Déconnexion réussie.' };
  }

  /**
   * Enregistre une nouvelle entreprise (Tenant) et crée son compte administrateur associé
   * directement dans PostgreSQL sur le serveur Contabo.
   */
  async registerTenant(dto: RegisterTenant) {
    const subdomain = dto.subdomain.toLowerCase();
    const email = dto.adminEmail.toLowerCase();
    const passwordHash = this.hashPassword(dto.adminPassword);

    return this.db.transaction(async (client) => {
      // 1. Vérifier si le sous-domaine existe déjà
      const existingTenant = await client.query(
        `SELECT id FROM public.tenants WHERE subdomain = $1 LIMIT 1`,
        [subdomain],
      );
      if (existingTenant.rows.length > 0) {
        throw new BadRequestException(
          'Ce sous-domaine est déjà enregistré ou réservé.',
        );
      }

      // 2. Vérifier si l'email existe déjà
      const existingUser = await client.query(
        `SELECT id FROM public.users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [email],
      );
      if (existingUser.rows.length > 0) {
        throw new BadRequestException(
          'Cette adresse email est déjà utilisée par un autre compte.',
        );
      }

      // 3. Créer l'entreprise (Tenant)
      const tenantRes = await client.query(
        `INSERT INTO public.tenants (name, subdomain, subscription_status)
         VALUES ($1, $2, 'trial')
         RETURNING id`,
        [dto.companyName, subdomain],
      );
      const tenantId = tenantRes.rows[0].id;

      // 4. Créer l'utilisateur local
      const userRes = await client.query(
        `INSERT INTO public.users (email, password_hash, is_active)
         VALUES ($1, $2, true)
         RETURNING id`,
        [email, passwordHash],
      );
      const userId = userRes.rows[0].id;

      // 5. Créer le profil correspondant
      await client.query(
        `INSERT INTO public.profiles (id, tenant_id, first_name, last_name, role)
         VALUES ($1, $2, $3, $4, 'tenant_admin')`,
        [userId, tenantId, dto.firstName, dto.lastName],
      );

      return {
        message: 'Entreprise et compte administrateur configurés avec succès.',
        tenantId,
        userId,
      };
    });
  }
}
