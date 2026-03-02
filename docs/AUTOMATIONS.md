# AUTOMATIONS

## 1) Automatizaciones nativas de Airtable

Se proponen automatizaciones nativas para flujos simples, de baja latencia y alta cercanía a datos.

## A1. Deliverable creado -> preparar aprobación + notificación

- **Trigger:** `When record created` en tabla `Deliverables`.
- **Condición:** `Status` vacío o `Draft`.
- **Acciones:**
  1. `Update record`: set `Status = Pending approval`, `Submitted At = NOW()`.
  2. `Create record` en `Approvals` con `Decision = Pending`.
  3. `Send email` al PM con link al registro.
- **Objetivo:** estandarizar ciclo de revisión sin pasos manuales.

## A2. Approval marcado Approved/Rejected -> sincronizar entregable

- **Trigger:** `When record matches conditions` en `Approvals` donde `Decision != Pending`.
- **Acciones:**
  1. `Find records` de `Deliverables` linked.
  2. `Update record` en `Deliverables`:
     - si `Decision = Approved` -> `Status = Approved`.
     - si `Decision = Rejected` -> `Status = Rejected`.
  3. set `Decided At = NOW()`.
- **Objetivo:** evitar inconsistencias entre tabla de aprobaciones y entregables.

## A3. Reminder diario de tareas vencidas al PM

- **Trigger:** `At scheduled time` (diario 08:30).
- **Acciones:**
  1. `Find records` en `Tasks` con `Status != Done` y `Deadline < TODAY()`.
  2. Agrupar por PM (lookup desde `Project`).
  3. Enviar email resumen por PM.
- **Objetivo:** reducir aging de tareas y mejorar predictibilidad.

## 2) Automatizaciones avanzadas: Airtable vs n8n vs Make/Zapier

## Criterio de decisión

| Criterio | Airtable Nativo | n8n | Make/Zapier |
|---|---|---|---|
| Complejidad lógica (loops, branching avanzado) | Baja | Alta | Media |
| Integraciones externas múltiples | Limitadas | Muy robustas | Robustas |
| Control de errores/reintentos | Básico | Avanzado | Medio |
| Escalabilidad de ejecuciones | Media | Alta (self-host) | Alta (SaaS, con costo) |
| Costo inicial | Bajo | Bajo/Medio | Medio/Alto |
| Observabilidad técnica | Básica | Alta | Media |

## Regla práctica

- Usar **Airtable nativo** para automatizaciones cortas y centradas en una base.
- Usar **n8n** para orquestación compleja, idempotencia, manejo de errores, integraciones API y control de costos a escala.
- Usar **Make/Zapier** cuando se prioriza time-to-market con conectores SaaS listos y baja carga de ingeniería.

## Qué va en n8n en este demo

- Intake por webhook con validación + branching.
- Notificación de approvals con reintentos y persistencia de timestamp.
- Digest diario consolidado con reglas temporales (48h) y mensaje formateado.

Razonamiento: estos flujos requieren mejor control de errores, logging y extensibilidad que el builder nativo.

## Observabilidad recomendada

- **Logs estructurados:** incluir `workflow`, `runId`, `recordId`, `action`, `status`.
- **Reintentos:** exponenciales para fallos transitorios (429/5xx/red).
- **Idempotencia:** usar `external_key` y/o campos `notification_sent_at`.
- **DLQ liviana:** tabla `Automation Failures` para eventos no recuperables.
- **Rate limiting:** respetar `Retry-After` y chunking de escrituras (máx. 10 records por request Airtable).

## Tabla de límites/riesgos

| Riesgo | Síntoma | Impacto | Mitigación |
|---|---|---|---|
| Rate limit Airtable (429) | Requests fallan intermitente | Backlog de sync/notificaciones | Retry con backoff + respetar `Retry-After`, batch de 10. |
| Falla de red/API externa | Timeout o 5xx | Automatización incompleta | Reintentos automáticos + alertas Slack/email. |
| Duplicados por re-ejecución | Registros repetidos | Datos inconsistentes | `external_key` + upsert por búsqueda previa. |
| Error de permisos | 401/403 | Flujos detenidos | Verificar scopes PAT y permisos de base. |
| Webhook caído | No entra intake | Pérdida de leads/demoras | Healthcheck periódico + endpoint alternativo. |
| Drift de esquema | Campo renombrado | Automatizaciones rotas | Convención de naming + changelog + tests smoke. |

## Recomendaciones de mejora continua

- Agregar tabla `Automation Runs` con métricas de latencia y tasa de error.
- Crear alertas por umbral (ej. >3 fallos seguidos).
- Implementar estrategia de replay para eventos fallidos.
- Versionar workflows (`v1`, `v2`) y documentar cambios de contrato.
