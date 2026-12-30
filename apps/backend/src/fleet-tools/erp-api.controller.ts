import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Headers,
  Req,
  Res,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import type { Response } from 'express';
import { FleetToolsService } from './fleet-tools.service';

@Controller('erp')
export class ErpApiController {
  constructor(private readonly service: FleetToolsService) {}

  private async verifyKey(apiKeyHeader: string | undefined, requiredScope?: string) {
    const key = apiKeyHeader?.trim();
    if (!key) {
      throw new UnauthorizedException('En-tête X-API-Key requis (format: sftm_live_...).');
    }
    const record = await this.service.authenticateApiKey(key);
    if (!record) {
      throw new UnauthorizedException('Clé API invalide ou désactivée.');
    }
    if (requiredScope && Array.isArray(record.scopes) && !record.scopes.includes(requiredScope)) {
      throw new ForbiddenException(`Permission manquante sur cette clé API : ${requiredScope}`);
    }
    return record;
  }

  // ── 1. OpenAPI 3.0.3 JSON Specification ───────────────────────────────────
  @Get('openapi.json')
  getOpenApiSpec(@Req() req: any) {
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || '212.56.41.133.sslip.io';
    return {
      openapi: '3.0.3',
      info: {
        title: 'SFTMGPS Enterprise ERP Integration API',
        version: '1.0.0',
        description:
          'API REST officielle pour connecter SFTMGPS à Odoo, Sage, SAP, Microsoft Dynamics et vos systèmes comptables/WMS. Authentification par clé API dédiée dans l’en-tête HTTP `X-API-Key`.',
      },
      servers: [{ url: `${proto}://${host}/api/v1/erp`, description: 'Serveur SFTMGPS Production' }],
      components: {
        securitySchemes: {
          ApiKeyAuth: {
            type: 'apiKey',
            in: 'header',
            name: 'X-API-Key',
            description: 'Clé API générée dans SFTMGPS → Médias & Comms → API & ERP (préfixe sftm_live_...)',
          },
        },
      },
      security: [{ ApiKeyAuth: [] }],
      paths: {
        '/vehicles': {
          get: {
            tags: ['Flotte'],
            summary: 'Lister les véhicules, kilométrages et dernières positions',
            responses: { '200': { description: 'Liste des véhicules du compte' } },
          },
        },
        '/telemetry': {
          get: {
            tags: ['Télémétrie'],
            summary: 'Positions GPS temps réel + valeurs capteurs calibrés (carburant, température)',
            responses: { '200': { description: 'Télémétrie live avec capteurs calibrés Wialon-Grade' } },
          },
        },
        '/fuel-summary': {
          get: {
            tags: ['Comptabilité & Carburant'],
            summary: 'Synthèse carburant & frais TCO par véhicule (prêt pour import comptable Odoo/Sage/SAP)',
            parameters: [
              {
                name: 'days',
                in: 'query',
                required: false,
                schema: { type: 'integer', default: 30, minimum: 1, maximum: 365 },
                description: 'Nombre de jours à agréger',
              },
            ],
            responses: { '200': { description: 'Synthèse carburant et dépenses en MAD' } },
          },
        },
        '/missions': {
          get: {
            tags: ['Missions & Dispatch'],
            summary: 'Lister les missions de transport',
            responses: { '200': { description: 'Liste des missions' } },
          },
          post: {
            tags: ['Missions & Dispatch'],
            summary: 'Créer et dispatcher une mission depuis votre ERP (Odoo/SAP)',
            requestBody: {
              required: true,
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['title'],
                    properties: {
                      title: { type: 'string', example: 'Livraison Bon #BL-2026-441' },
                      vehicle_id: { type: 'string', format: 'uuid' },
                      destination: { type: 'string', example: 'Tanger Med Zone Franche' },
                      priority: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium' },
                      due_date: { type: 'string', format: 'date', example: '2026-12-31' },
                      notes: { type: 'string' },
                    },
                  },
                },
              },
            },
            responses: { '201': { description: 'Mission créée' } },
          },
        },
      },
    };
  }

  // ── 2. Interactive Swagger UI HTML ────────────────────────────────────────
  @Get('docs')
  getSwaggerHtml(@Res() res: Response) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SFTMGPS — Documentation API ERP (OpenAPI / Swagger)</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background: #0b111b; }
    .topbar { display: none !important; }
    .sftm-banner { background: #080d15; color: #f8fafc; padding: 14px 24px; border-bottom: 1px solid rgba(255,255,255,0.08); font-family: Inter, system-ui, sans-serif; display: flex; align-items: center; justify-content: space-between; }
    .sftm-banner h1 { margin: 0; font-size: 16px; font-weight: 600; }
    .sftm-banner span { font-size: 12px; color: #10b981; background: rgba(16,185,129,0.12); padding: 4px 10px; border-radius: 6px; }
    .swagger-ui { background: #ffffff; min-height: calc(100vh - 54px); padding-bottom: 40px; }
  </style>
</head>
<body>
  <div class="sftm-banner">
    <h1>SFTMGPS — API d’Intégration ERP (Odoo, Sage, SAP)</h1>
    <span>OpenAPI 3.0.3 • Auth: X-API-Key</span>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '/api/v1/erp/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
      });
    };
  </script>
</body>
</html>`);
  }

  // ── 3. Authenticated ERP Endpoints ────────────────────────────────────────
  @Get('vehicles')
  async getVehicles(@Headers('x-api-key') apiKey?: string) {
    const auth = await this.verifyKey(apiKey, 'vehicles:read');
    return this.service.erpListVehicles(auth.tenant_id);
  }

  @Get('telemetry')
  async getTelemetry(@Headers('x-api-key') apiKey?: string) {
    const auth = await this.verifyKey(apiKey, 'telemetry:read');
    return this.service.erpListTelemetry(auth.tenant_id);
  }

  @Get('fuel-summary')
  async getFuelSummary(@Headers('x-api-key') apiKey?: string, @Query('days') days?: string) {
    const auth = await this.verifyKey(apiKey, 'fuel:read');
    return this.service.erpFuelSummary(auth.tenant_id, days ? Number(days) : 30);
  }

  @Get('missions')
  async getMissions(@Headers('x-api-key') apiKey?: string) {
    const auth = await this.verifyKey(apiKey, 'missions:write');
    const tasks = await this.service.listTasks(auth.tenant_id);
    return { count: tasks.length, missions: tasks };
  }

  @Post('missions')
  async createMission(@Headers('x-api-key') apiKey: string | undefined, @Body() body: any) {
    const auth = await this.verifyKey(apiKey, 'missions:write');
    return this.service.createTask(auth.tenant_id, body);
  }
}
