# INTERFACES_AND_PERMISSIONS

## Objetivo

Diseñar mini-apps de Airtable Interfaces por rol para reducir errores operativos, evitar exposición de datos sensibles y bajar dependencia de usuarios técnicos.

Roles definidos:
- `Admin`
- `PM`
- `Cliente`
- `Finanzas`

## Matriz de permisos (tabla/campo)

Leyenda:
- `R` = Read
- `RW` = Read/Write
- `-` = Sin acceso

| Tabla / Rol | Admin | PM | Cliente | Finanzas |
|---|---|---|---|---|
| `Clients` | RW | R | R (solo su cliente) | R |
| `Projects` | RW | RW | R (solo proyectos propios) | R |
| `Tasks` | RW | RW | R (resumen) | R |
| `Deliverables` | RW | RW | RW (solo `Decision` vía approvals) | R |
| `Approvals` | RW | RW | RW (`Decision`, `Client Comment`) | R |
| `Invoices` | RW | R | R (solo emitidas al cliente) | RW |
| `Time Entries` | RW | RW | - | R |

## Restricciones de campo recomendadas

- `Cliente` no debe editar: `Budget`, `Internal Notes`, `Health Score`.
- `PM` no debe editar: `Invoice Amount`, `Paid At`.
- `Finanzas` no debe editar: `Task Status`, `Deliverable content`.
- `Admin` mantiene acceso completo para soporte/operación.

## Interface 1: PM Dashboard

Objetivo: visibilidad rápida de riesgos, bloqueos y deadlines próximos.

### Paso a paso

1. Crear Interface: `PM Dashboard`.
2. Añadir página tipo `Dashboard`.
3. Agregar componentes:
   - KPI: `Projects At Risk` (`Projects` filtrando `Health Status = Critical` o `Tasks Blocked > 0`).
   - Lista: `Tasks blocked`.
   - Lista: `Tasks due in <= 3 days`.
   - Timeline: `Deliverables by Due Date`.
4. Filtros globales:
   - `PM`
   - `Client`
   - `Status`
5. Configurar acciones rápidas:
   - Cambiar `Task Status`
   - Reasignar `Assignee`
6. Aplicar permisos: PM puede editar tareas y proyectos, no facturas.

### Placeholders de screenshots

- `docs/assets/pm-dashboard-overview.png`
- `docs/assets/pm-dashboard-risks-widget.png`

### Checklist manual

- [ ] Interface visible solo a grupo PM/Admin.
- [ ] Filtro por PM activo por defecto.
- [ ] Campo `Health Score` visible en tarjeta de proyecto.
- [ ] Vista `Blocked` ordenada por `Deadline asc`.
- [ ] No se muestran campos financieros.

## Interface 2: Client Portal

Objetivo: experiencia simple para revisar entregables y aprobar/rechazar sin fricción.

### Paso a paso

1. Crear Interface: `Client Portal`.
2. Página `Deliverables` con filtro fijo por cliente autenticado.
3. Componentes:
   - Grid de `Deliverables` (`Status`, `Version`, `Due Date`).
   - Formulario de `Approvals` (campos: `Decision`, `Client Comment`).
   - Historial de versiones por entregable.
4. Automatización conectada:
   - Al cambiar `Decision`, actualizar `Deliverable Status` y `Decided At`.
5. Aplicar permisos:
   - Cliente puede crear/editar solo approvals de su organización.

### Placeholders de screenshots

- `docs/assets/client-portal-deliverables.png`
- `docs/assets/client-portal-approval-form.png`

### Checklist manual

- [ ] Filtrado por cliente validado (sin fuga multi-tenant).
- [ ] Botón de aprobación visible solo en `Pending approval`.
- [ ] Campos internos ocultos (`external_key`, notas internas, margen).
- [ ] Mensaje post-acción confirma recepción.

## Interface 3: Finance View

Objetivo: controlar cobranza, aging y estado de facturas.

### Paso a paso

1. Crear Interface: `Finance View`.
2. Página `Invoices` con:
   - Tabla principal (`Invoice Number`, `Client`, `Amount`, `Status`, `Due Date`, `Paid At`).
   - KPI: `Outstanding Amount`.
   - KPI: `Overdue Invoices`.
3. Filtros:
   - `Status` (`Sent`, `Overdue`)
   - rango de `Due Date`
4. Acción rápida:
   - `Mark as Paid` (set `Status = Paid`, `Paid At = now`).
5. Permisos: Finanzas RW solo en `Invoices`.

### Placeholders de screenshots

- `docs/assets/finance-view-overview.png`
- `docs/assets/finance-view-aging.png`

### Checklist manual

- [ ] Columnas ordenadas por vencimiento.
- [ ] `Status` coloreado por riesgo.
- [ ] Acción `Mark as Paid` requiere confirmación.
- [ ] PM y Cliente con acceso lectura únicamente.

## Buenas prácticas operativas

- Mantener naming consistente entre tablas/campos para facilitar API + automatizaciones.
- Versionar cambios de interfaz en changelog interno (fecha, responsable, impacto).
- Probar permisos con usuarios de prueba por rol antes de producción.
- Evitar campos editables redundantes cuando existe valor derivado por fórmula/rollup.
