# PROCESS_MAP

## Flujo E2E (Agency Ops Hub)

```mermaid
flowchart LR
    A[Intake Webhook/Form] --> B[Create/Upsert Client]
    B --> C[Create Project]
    C --> D[Create Initial Tasks]
    D --> E[Produce Deliverable]
    E --> F[Set Pending Approval]
    F --> G{Client Decision}
    G -- Approved --> H[Update Deliverable: Approved]
    G -- Rejected --> I[Update Deliverable: Rejected + Rework Task]
    H --> J[Generate Invoice]
    I --> D
    J --> K[Finance Follow-up]
    K --> L{Paid?}
    L -- Yes --> M[Close Invoice + Project Health Update]
    L -- No --> N[Reminder + Aging]
```

## Flujo de errores y resiliencia

```mermaid
flowchart TD
    A[Workflow starts] --> B[Call Slack/Email/Webhook]
    B --> C{HTTP OK?}
    C -- Yes --> D[Mark notification_sent_at]
    C -- No --> E[Retry with backoff]
    E --> F{Success in retries?}
    F -- Yes --> D
    F -- No --> G[Write failure in Automation Failures table]
    G --> H[Notify Ops channel]
    H --> I[Manual replay from runbook]
```

## Registro de errores recomendado

Campos mínimos para tabla `Automation Failures`:
- `workflow_name`
- `execution_id`
- `entity_type`
- `entity_id`
- `step`
- `error_message`
- `payload_snapshot`
- `retry_count`
- `first_failed_at`
- `last_retry_at`
- `resolved_at`

## Política de reintento sugerida

- 1er retry: +30s
- 2do retry: +90s
- 3er retry: +5m
- Si falla 3 veces: marcar como `manual_intervention_required`.
