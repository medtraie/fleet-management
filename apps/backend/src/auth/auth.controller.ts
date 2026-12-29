import { Controller, Post, Body, HttpCode, HttpStatus, Req, UseGuards, HttpException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginInputSchema, RegisterTenantSchema } from '@fleet/shared';
import { AuthGuard } from './guards/auth.guard';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly rateBuckets = new Map<string, number[]>();

  constructor(private readonly authService: AuthService) {}

  private getClientIp(req: any): string {
    const xff = req?.headers?.['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim();
    }
    return req?.ip || req?.socket?.remoteAddress || 'unknown';
  }

  private enforceRateLimit(key: string, maxRequests: number, windowMs: number, message: string) {
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (this.rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
    if (recent.length >= maxRequests) {
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.rateBuckets.set(key, recent);
    if (this.rateBuckets.size > 5000) {
      for (const [k, list] of this.rateBuckets.entries()) {
        if (!list.length || list[list.length - 1] <= cutoff) {
          this.rateBuckets.delete(k);
        }
      }
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login a user and return session tokens' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Req() req: any, @Body() body: any) {
    const ip = this.getClientIp(req);
    const emailKey = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    this.enforceRateLimit(
      `login:${ip}:${emailKey}`,
      10,
      15 * 60 * 1000,
      'Trop de tentatives de connexion. Veuillez réessayer dans 15 minutes.',
    );
    const parsed = LoginInputSchema.parse(body);
    return this.authService.login(parsed);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate session tokens using a refresh token' })
  @ApiResponse({ status: 200, description: 'Tokens rotated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refresh(@Body('refreshToken') refreshToken: string) {
    return this.authService.refresh(refreshToken);
  }

  @Post('logout')
  @UseGuards(AuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Log out user session and invalidate token' })
  @ApiResponse({ status: 200, description: 'Logged out successfully' })
  async logout(@Req() req: any) {
    return this.authService.logout(req.token);
  }

  @Post('register-tenant')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new tenant company and its administrator account' })
  @ApiResponse({ status: 201, description: 'Tenant registered successfully' })
  @ApiResponse({ status: 400, description: 'Invalid parameters or subdomain already in use' })
  async registerTenant(@Req() req: any, @Body() body: any) {
    const ip = this.getClientIp(req);
    this.enforceRateLimit(
      `register:${ip}`,
      5,
      60 * 60 * 1000,
      'Trop de créations de compte depuis cette adresse IP. Réessayez plus tard.',
    );
    const parsed = RegisterTenantSchema.parse(body);
    return this.authService.registerTenant(parsed);
  }
}
