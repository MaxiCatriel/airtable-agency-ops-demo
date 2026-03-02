# RUNBOOK

## 1) Prerrequisitos

- Node.js 20+
- npm 10+
- Airtable base creada con tablas de `docs/DATA_MODEL.md`
- Token PAT de Airtable con permisos de lectura/escritura sobre la base
- Instancia n8n (cloud o self-host)

## 2) Setup local

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Configurar entorno:
   ```bash
   cp .env.example .env
   ```
3. Completar `.env`:
   - `AIRTABLE_PAT`
   - `AIRTABLE_BASE_ID`
   - `SLACK_WEBHOOK_URL`
   - opcional: `AIRTABLE_FALLBACK_TABLE`, `AIRTABLE_TIMEOUT_MS`

## 3) Verificación rápida

```bash
npm run healthcheck
```

Resultado esperado:
- `healthcheck.meta_ok` si Meta API está disponible, o
- `healthcheck.fallback_ok` si usa fallback de records.

## 4) Cargar dataset demo

```bash
npm run seed
```

Resultado esperado:
- Crea o actualiza `Clients`, `Projects`, `Tasks`, `Deliverables`, `Approvals`, `Invoices`.
- Re-ejecutable sin duplicados por `external_key`.

## 5) Recalcular salud de proyectos

```bash
npm run sync
```

Resultado esperado:
- Actualiza `Health Score` y `Health Status` en `Projects`.

## 6) Importar workflows n8n

1. Abrir n8n -> `Workflows` -> `Import from file`.
2. Importar:
   - `n8n/workflows/01-intake-webhook-to-airtable.json`
   - `n8n/workflows/02-approval-notify.json`
   - `n8n/workflows/03-daily-digest-to-slack.json`
3. Configurar variables de entorno en n8n:
   - `AIRTABLE_PAT`
   - `AIRTABLE_BASE_ID`
   - `SLACK_WEBHOOK_URL`
4. Revisar nodos HTTP (según versión de n8n puede variar naming de parámetros).
5. Activar workflows.

## 7) Troubleshooting

## Error 401 (Unauthorized)

Síntomas:
- `Airtable respondió con status 401`.

Chequeos:
- PAT inválido o expirado.
- PAT sin scope suficiente (`data.records:read/write`, meta read si usás `listTables`).
- Base no compartida al token.

## `AIRTABLE_BASE_ID` incorrecto

Síntomas:
- 404 en endpoints de Airtable.

Chequeos:
- Verificar prefijo `app...` correcto.
- Confirmar que la base existe en el workspace del PAT.

## Rate limit (429)

Síntomas:
- errores intermitentes en seed/sync/workflows.

Mitigaciones:
- El cliente implementa retry/backoff y respeta `Retry-After`.
- Reducir concurrencia y usar batch de 10 records.

## Webhook caído (n8n/Slack/email)

Síntomas:
- intake sin crear registros, o notificaciones faltantes.

Chequeos:
- URL de webhook activa.
- Workflow habilitado en n8n.
- DNS/firewall/proxy.

Acción:
- Reintentar ejecución desde n8n.
- Registrar fallo en tabla `Automation Failures` y replay manual.

## 8) Checklist de demo para entrevistas

- [ ] `npm test` en verde.
- [ ] `npm run healthcheck` funcionando.
- [ ] `npm run seed` crea dataset sin duplicados.
- [ ] `npm run sync` actualiza Health Score.
- [ ] Diagramas Mermaid renderizan.
- [ ] Workflows n8n importados y validados.
