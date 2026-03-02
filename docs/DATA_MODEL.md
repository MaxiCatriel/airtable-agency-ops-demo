# DATA_MODEL

## Objetivo de diseño

El modelo está orientado a un contexto de agencia con múltiples clientes/proyectos y crecimiento incremental sin romper procesos existentes. Se priorizan:

- **Escalabilidad:** relaciones explícitas y campos computados para reportes sin duplicar lógica en múltiples vistas.
- **Integridad:** `external_key` para idempotencia en integraciones y seed.
- **Mantenibilidad:** convenciones de naming consistentes y separación entre estado manual vs estado derivado.

## Tablas y campos

## 1) `Clients`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `Name` | Single line text | Nombre comercial del cliente. |
| `external_key` | Single line text (unique) | Clave estable para idempotencia API. |
| `Industry` | Single line text | Segmentación para reporting. |
| `Primary Contact Email` | Email | Contacto operativo principal. |
| `Status` | Single select (`Onboarding`, `Active`, `Paused`) | Estado operativo del cliente. |
| `Projects` | Linked record -> `Projects` | Relación 1:N cliente-proyecto. |
| `Open Invoices Amount` | Rollup (`Invoices`.`Amount`) | Control de deuda abierta. |

## 2) `Projects`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `Name` | Single line text | Nombre del proyecto. |
| `external_key` | Single line text (unique) | Clave de integración/seed. |
| `Client` | Linked record -> `Clients` | Cliente dueño del proyecto. |
| `PM` | Collaborator | Responsable operativo. |
| `Status` | Single select (`Planning`, `On Track`, `At Risk`, `Completed`) | Estado manual para gestión. |
| `Start Date` | Date | Inicio comprometido. |
| `Deadline` | Date | Fecha objetivo. |
| `Budget` | Currency | Presupuesto comprometido. |
| `Tasks` | Linked record -> `Tasks` | Relación 1:N proyecto-tareas. |
| `Deliverables` | Linked record -> `Deliverables` | Salidas entregables del proyecto. |
| `Task Count` | Rollup (`Tasks`) | Total de tareas. |
| `Tasks Done` | Rollup (`Tasks`.`Status`) | Conteo done. |
| `Tasks Blocked` | Rollup (`Tasks`.`Status`) | Conteo blocked. |
| `Overdue Tasks` | Rollup (`Tasks`.`Is Overdue`) | Conteo tareas vencidas. |
| `Health Score` | Number (0-100) | Score operativo calculado por `sync`. |
| `Health Status` | Single select (`Healthy`, `Watch`, `Critical`) | Banda de salud para interface PM. |

## 3) `Tasks`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `Name` | Single line text | Nombre de tarea. |
| `external_key` | Single line text (unique) | Clave de idempotencia. |
| `Project` | Linked record -> `Projects` | Proyecto al que pertenece. |
| `Assignee` | Email o Collaborator | Responsable de ejecución. |
| `Status` | Single select (`Todo`, `In Progress`, `Blocked`, `Done`) | Estado operativo. |
| `Priority` | Single select (`Low`, `Medium`, `High`) | Priorización. |
| `Deadline` | Date | Fecha límite. |
| `Is Overdue` | Formula | Marca vencimiento no completado. |

## 4) `Deliverables`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `Name` | Single line text | Nombre entregable. |
| `external_key` | Single line text (unique) | Clave para integraciones. |
| `Project` | Linked record -> `Projects` | Proyecto asociado. |
| `Task` | Linked record -> `Tasks` | Tarea que originó el entregable. |
| `Status` | Single select (`Draft`, `Pending approval`, `Approved`, `Rejected`) | Estado del entregable. |
| `Version` | Single line text | Versionado simple (`v1`, `v2`). |
| `Due Date` | Date | Fecha objetivo del entregable. |
| `Submitted At` | DateTime | Timestamp de envío al cliente. |
| `notification_sent_at` | DateTime | Control de notificación externa (n8n). |

## 5) `Approvals`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `external_key` | Single line text (unique) | Idempotencia eventos de aprobación. |
| `Deliverable` | Linked record -> `Deliverables` | Entregable evaluado. |
| `Client` | Linked record -> `Clients` | Cliente aprobador. |
| `Decision` | Single select (`Pending`, `Approved`, `Rejected`) | Resultado formal. |
| `Client Comment` | Long text | Feedback del cliente. |
| `Decided At` | DateTime | Timestamp de decisión. |
| `Approved By` | Single line text | Nombre/email del aprobador. |

## 6) `Invoices`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `Invoice Number` | Single line text | Identificador humano. |
| `external_key` | Single line text (unique) | Idempotencia de facturación. |
| `Client` | Linked record -> `Clients` | Cliente facturado. |
| `Project` | Linked record -> `Projects` | Proyecto origen. |
| `Amount` | Currency | Monto. |
| `Status` | Single select (`Draft`, `Sent`, `Paid`, `Overdue`) | Estado de cobro. |
| `Due Date` | Date | Vencimiento. |
| `Paid At` | DateTime | Fecha de cobro. |

## 7) (Opcional) `Time Entries`

| Campo | Tipo Airtable | Uso |
|---|---|---|
| `external_key` | Single line text | Idempotencia de timesheets. |
| `Task` | Linked record -> `Tasks` | Tarea imputada. |
| `Project` | Lookup desde `Task` | Proyecto derivado. |
| `Hours` | Number | Horas registradas. |
| `Billable` | Checkbox | Flag facturable. |
| `Entry Date` | Date | Fecha de trabajo. |

## Fórmulas Airtable (ejemplos reales)

## Estado derivado del proyecto

Campos previos requeridos:
- `Task Count` (rollup)
- `Tasks Done` (rollup)
- `Tasks Blocked` (rollup)

```text
IF(
  {Task Count}=0,
  "Planning",
  IF(
    {Tasks Blocked}>0,
    "At Risk",
    IF(
      {Tasks Done}={Task Count},
      "Completed",
      "On Track"
    )
  )
)
```

## SLA / días hasta deadline

En `Projects` o `Tasks`:

```text
DATETIME_DIFF({Deadline}, TODAY(), "days")
```

Versión legible:

```text
IF(
  DATETIME_DIFF({Deadline}, TODAY(), "days") < 0,
  "Overdue",
  DATETIME_DIFF({Deadline}, TODAY(), "days") & " days left"
)
```

## Salud del proyecto (score 0-100)

Ejemplo directo por fórmula (sin sync externo):

```text
MAX(
  0,
  MIN(
    100,
    100
    - ({Tasks Blocked} * 16)
    - ({Overdue Tasks} * 12)
    + IF({Task Count}=0, -12, ROUND(({Tasks Done}/{Task Count}) * 12))
    - IF(DATETIME_DIFF({Deadline}, TODAY(), "days") < 0, 20, 0)
  )
)
```

## Trade-offs y decisiones

- **`external_key` en todas las entidades de integración:** aumenta disciplina de modelado pero evita duplicados al re-ejecutar seed/workflows.
- **Estado manual + estado derivado:** permite criterio humano (PM) sin perder telemetría objetiva.
- **Rollups para KPIs operativos:** simplifica interfaces y filtros, pero exige consistencia en links.
- **Health Score sincronizado por código (`sync`):** facilita evolucionar reglas fuera de fórmulas largas; costo: job adicional.
- **Table-per-entity vs campos denormalizados:** se evita deuda técnica temprana y se habilita reporting más confiable.

## ERD (Mermaid)

```mermaid
erDiagram
    CLIENTS ||--o{ PROJECTS : owns
    CLIENTS ||--o{ INVOICES : billed
    CLIENTS ||--o{ APPROVALS : decides

    PROJECTS ||--o{ TASKS : contains
    PROJECTS ||--o{ DELIVERABLES : produces
    PROJECTS ||--o{ INVOICES : generates

    TASKS ||--o{ DELIVERABLES : supports
    DELIVERABLES ||--o{ APPROVALS : reviewed_by
    TASKS ||--o{ TIME_ENTRIES : tracks
```
