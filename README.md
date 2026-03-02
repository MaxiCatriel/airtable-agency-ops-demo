# airtable-agency-ops-demo

Portfolio técnico para entrevistas de **Airtable Developer (Agency)**: diseña y opera un **Agency Ops Hub** con modelo relacional en Airtable, interfaces por rol, automatizaciones nativas y orquestación externa con n8n.

## Qué resuelve

Este repo demuestra cómo construir un sistema operativo de agencia para:
- Clientes
- Proyectos
- Tareas
- Entregables
- Aprobaciones
- Facturas
- (Opcional) Time Entries

Enfoque: **escalabilidad, integridad, mantenibilidad y baja fricción operativa**.

## Features principales

- Modelo de datos Airtable documentado con trade-offs y ERD Mermaid.
- Diseño de Interfaces por rol (Admin, PM, Cliente, Finanzas) y matriz de permisos.
- Automatizaciones nativas de Airtable con triggers/acciones claros.
- Integración TypeScript (Node 20) con:
  - Airtable API (PAT + Base ID)
  - retries con backoff + timeout
  - logging estructurado
  - idempotencia en seed
  - sync de health score
- 3 workflows n8n importables para intake, notificaciones de approval y digest diario.
- CI con lint + tests (Vitest).

## Demo en 5 minutos

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Crear `.env` desde `.env.example`:
   ```bash
   cp .env.example .env
   ```
3. Configurar una base Airtable con las tablas/campos indicados en [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md).
4. Probar conectividad:
   ```bash
   npm run healthcheck
   ```
5. Sembrar datos demo:
   ```bash
   npm run seed
   ```
6. Recalcular salud de proyectos:
   ```bash
   npm run sync
   ```
7. Importar workflows de `n8n/workflows/` en n8n (ver [`docs/RUNBOOK.md`](docs/RUNBOOK.md)).

## CLI

- `npm run healthcheck`: valida env vars y conectividad Airtable (Meta API con fallback).
- `npm run seed`: inserta/actualiza datos demo idempotentes usando `external_key`.
- `npm run sync`: recalcula y actualiza `Health Score` + `Health Status` en proyectos.
- `npm test`: ejecuta tests unitarios.
- `npm run lint`: lint básico de TypeScript.

## Workflows n8n incluidos

- `01-intake-webhook-to-airtable.json`: intake por webhook -> crea cliente/proyecto/tareas iniciales.
- `02-approval-notify.json`: detecta entregables pendientes -> notifica por Slack -> marca timestamp de notificación.
- `03-daily-digest-to-slack.json`: resumen diario de tareas bloqueadas/vencidas/próximas 48h.

Los JSON son realistas y listos para importar; según versión de n8n puede requerirse ajustar parámetros menores de nodos/credenciales.

## Qué mostrar en entrevista

1. Decisiones de modelado: claves externas, relaciones, rollups, fórmulas de estado/SLA/salud.
2. Estrategia de permisos: reducción de errores por rol y minimización de dependencia técnica.
3. Automatizaciones: qué se resuelve nativo vs qué conviene en n8n/Make/Zapier y por qué.
4. Robustez de integraciones: timeout, retries, idempotencia, logging y manejo de límites/riesgos.
5. Cultura operativa: runbook, troubleshooting, backlog de mejora continua.

## Backlog de mejoras (mejora continua)

1. Añadir tabla `Automation Failures` + replay UI para incidentes.
2. Implementar webhook de Airtable (si disponible en plan) para reducir polling.
3. Extender `sync` para incluir burn rate de horas (`Time Entries`).
4. Agregar pruebas de integración con mocks de Airtable/Slack.
5. Publicar dashboard de métricas operativas (SLA approvals, overdue trend, DSO facturas).

## Documentación

- [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md)
- [`docs/INTERFACES_AND_PERMISSIONS.md`](docs/INTERFACES_AND_PERMISSIONS.md)
- [`docs/AUTOMATIONS.md`](docs/AUTOMATIONS.md)
- [`docs/PROCESS_MAP.md`](docs/PROCESS_MAP.md)
- [`docs/RUNBOOK.md`](docs/RUNBOOK.md)

## Seguridad

- No se incluyen secrets reales.
- Se usa `.env` para `AIRTABLE_PAT`, `AIRTABLE_BASE_ID`, `SLACK_WEBHOOK_URL`.
- El logger evita exponer tokens.

## English Summary (Short)

This repository is a portfolio-ready Airtable Agency Ops demo.  
It models clients, projects, tasks, deliverables, approvals, and invoices.  
The data model is documented with ERD, formulas, and scaling trade-offs.  
Role-based interfaces are designed for Admin, PM, Client, and Finance users.  
Native Airtable automations cover common operational workflows.  
Advanced orchestration is implemented with realistic n8n workflows.  
A lightweight Node.js + TypeScript integration service is included.  
It provides healthcheck, idempotent seed, and project health sync commands.  
The Airtable API client supports pagination, timeout, retry, and backoff.  
Unit tests validate health scoring, env validation, and retry behavior.  
A CI pipeline runs lint and tests on every push/PR.  
The project is intentionally interview-focused and demo-friendly.  
It highlights architectural decision-making, reliability, and maintainability.
