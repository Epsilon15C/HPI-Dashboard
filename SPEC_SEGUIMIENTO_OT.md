# ESPECIFICACIÓN TÉCNICA Y FUNCIONAL (SDD)
## Módulo de Seguimiento de Estados, Fechas y Plazos de OT — HPI Manufacturing

- **Versión de la Especificación:** 1.0.0
- **Metodología:** Spec-Driven Development (SDD) & Test-Driven Development (TDD)
- **Estado:** Congelado / Base para Fase TDD
- **Fuente de Datos:** `SEGUIMIENTO_OT.xlsx` (Hoja `Seguimiento OT`)

---

## 1. Alcance y Propósito del Módulo

Este módulo amplía la plataforma HPI con un panel independiente (accesible desde la barra lateral modular) para realizar el **seguimiento operativo y gerencial del ciclo de vida de las Órdenes de Trabajo (OT)** en taller, controlando:

1. **Estado actual efectivo de cada OT** (con corrección automática de garantías).
2. **Hitos temporales clave:**
   - `Fecha de Ingreso` (recepción del componente).
   - `Fecha de Aprobación` (aceptación del cliente tras recibir la cotización).
   - `Fecha de Entrega` (`Fecha por Entregar`, comprometida con el cliente).
3. **Detección determinística de retrasos y riesgo de vencimiento**, parametrizada por fecha de referencia para garantizar pruebas unitarias determinísticas y cálculos actualizados en tiempo real.

---

## 2. Contrato de Datos de Entrada (`SEGUIMIENTO_OT.xlsx`)

### 2.1 Estructura de Hoja y Cabeceras
- La fila 1 del Excel (índice `0`) contiene encabezados agrupados de macro-fases (`RECEPCIÓN DEL COMPONENTE`, `PLANEAMIENTO / PRODUCCIÓN`, `DESPACHO Y FACTURACIÓN`).
- La fila 2 del Excel (índice `1`) contiene los nombres reales de columna. El parser debe detectar automáticamente la fila que contiene `OT` y `Estado OT` (por defecto índice `1`).

### 2.2 Esquema de Columnas Relevantes

| Nombre de Columna en Excel | Tipo Canónico | Obligatorio | Regla de Validación / Transformación |
| :--- | :--- | :---: | :--- |
| `OT` | Texto | Sí | Identificador de la OT (ej. `2411`, `G.2352.1`). Limpiar espacios y pasar a mayúsculas. Descartar filas sin `OT`. |
| `Unidad de Negocio` | Texto | No | Ej. `Hidráulica`, `Mecanizado`, `Transmisiones`. |
| `Cliente` | Texto | No | Razón social del cliente. |
| `Pieza / Componente` | Texto | No | Descripción del componente atendido. |
| `Observaciones` | Texto | No | Comentarios de taller/planeamiento. |
| `Prioridad` | Texto | No | Valores: `Urgente`, `Alta`, `Media`, `Baja`. Si es `"Seleccione"` o vacío, imputar `undefined` / `"Normal"`. |
| `Estado OT` | Texto | Sí | Estado reportado en origen. Sujeto a sobrescritura por la **Regla de Garantía** (Sección 3.1). |
| `Fecha de Ingreso` | Fecha (`YYYY-MM-DD`) | No | Normalizar fechas Excel, ISO o texto; descartar `"0000-00-00..."`. |
| `Fecha Evaluación` | Fecha (`YYYY-MM-DD`) | No | Fecha de evaluación técnica. |
| `Fecha Envío Evaluación` | Fecha (`YYYY-MM-DD`) | No | Fecha de envío de cotización/evaluación. |
| `Fecha Aprobación` | Fecha (`YYYY-MM-DD`) | No | Fecha en que el cliente aprueba el trabajo. Limpiar horas (`YYYY-MM-DD HH:mm:ss` $\rightarrow$ `YYYY-MM-DD`) y descartar `"0000-00-00..."`. |
| `N° Días` | Entero ($\ge 0$) | No | Plazo en días comprometido. |
| `Fecha por Entregar` | Fecha (`YYYY-MM-DD`) | No | Fecha de entrega acordada con el cliente. |
| `Estado de Plazo` | Texto | No | Texto referencial del Excel (`En fecha`, `Fuera de fecha`, `Entregado en plazo`, `Entregado fuera de fecha`). |
| `Fecha Proyectada 1` | Fecha (`YYYY-MM-DD`) | No | Reprogramación 1. |
| `Fecha Proyectada 2` | Fecha (`YYYY-MM-DD`) | No | Reprogramación 2. |
| `Fecha Proyectada Taller` | Fecha (`YYYY-MM-DD`) | No | Fecha estimada interna de taller. |
| `Fecha de Término` | Fecha (`YYYY-MM-DD`) | No | Fecha real de término en taller. |
| `Fecha de Despacho` | Fecha (`YYYY-MM-DD`) | No | Fecha real de despacho al cliente. |
| `OC` / `Cotización` / `Guías` / `Picking` / `Facturas` | Texto | No | Trazabilidad administrativa y de cierre. |

---

## 3. Reglas de Negocio y Máquina de Estados

### 3.1 Regla Obligatoria de Garantía (Override por Prefijo `G`)
Debido a inconsistencias en la fuente de exportación, no todas las OTs de garantía tienen `"En Garantia"` en la columna `Estado OT`.

- **Condición:** Si el código de `OT` limpio (sin espacios externos, en mayúsculas) **comienza con la letra `"G"`** (ej. `G.2352.1`, `G-100`, `G2070.1`):
  - `esGarantia = true`
  - **Se ignora el valor de `Estado OT`** del Excel para la clasificación principal.
  - `estadoEfectivo = "En Garantía"`
  - Se conserva `estadoOriginal` como metadato de referencia/auditoría.

### 3.2 Clasificación de Estados Activos vs. Cerrados
Para el cálculo de retraso operativo:

- **Estados Cerrados (`ESTADOS_CERRADOS`):**
  - `"Completado"` (confirmado por regla de negocio: ya se considera cerrada para el cálculo de retraso)
  - `"Liquidado/Facturado"`
  - `"Anulado"`
  - `"Devolucion"`
  - `"No Aprobado"`
- **Estados Activos:** Todo estado efectivo que no pertenezca a `ESTADOS_CERRADOS` (incluyendo `"Recibido"`, `"En evaluación"`, `"Evaluación OK"`, `"En cotizacion"`, `"Espera V.B. Comercial"`, `"V.B Comercial"`, `"En reparación"`, y **`"En Garantía"`**).

### 3.3 Agrupación en Macro-Etapas (`MacroEtapaOT`)
1. `GARANTIA`: Toda OT con `estadoEfectivo === "En Garantía"` (incluye todas las `G.*`).
2. `RECEPCION_EVALUACION`: `Recibido`, `En evaluación`, `Evaluación OK`.
3. `ESPERA_APROBACION`: `En cotizacion`, `Espera V.B. Comercial`, `V.B Comercial`.
4. `EN_REPARACION`: `En reparación`.
5. `CERRADA`: `Completado`, `Liquidado/Facturado`, `Devolucion`, `Anulado`, `No Aprobado`.

---

## 4. Algoritmo de Plazo y Retraso (`EstadoPlazoCalculado`)

Dada una OT y una `fechaReferencia` (formato `YYYY-MM-DD`, por defecto la fecha local actual):

### 4.1 OTs Cerradas (`estaCerrada === true`)
- Si el estado efectivo es `Anulado`, `Devolucion` o `No Aprobado`:
  - `estadoPlazoCalculado = "CERRADA_OTRO"`
- Si el estado efectivo es `Completado` o `Liquidado/Facturado`:
  - Determinar `fechaRealEntrega = fechaDespacho || fechaTermino`.
  - Si existen `fechaRealEntrega` y `fechaPorEntregar`:
    - Si `fechaRealEntrega > fechaPorEntregar` $\implies$ `"ENTREGADA_FUERA_FECHA"` con `diasAtraso = diffDias(fechaRealEntrega, fechaPorEntregar)`.
    - Si `fechaRealEntrega <= fechaPorEntregar` $\implies$ `"ENTREGADA_A_TIEMPO"` (`diasAtraso = 0`).
  - Si falta alguna de esas fechas, usar el texto de `estadoPlazoExcel` como respaldo:
    - Si contiene `"fuera de fecha"` $\implies$ `"ENTREGADA_FUERA_FECHA"`.
    - Si contiene `"en plazo"` o `"en fecha"` $\implies$ `"ENTREGADA_A_TIEMPO"`.
    - En otro caso $\implies$ `"CERRADA_OTRO"`.

### 4.2 OTs Activas (`estaCerrada === false`)
- **Caso A — Sin `fechaPorEntregar`:**
  - `estadoPlazoCalculado = "SIN_FECHA_ENTREGA"`
  - Se calcula `diasEnTaller = diffDias(fechaReferencia, fechaIngreso)` (si existe `fechaIngreso`).
- **Caso B — Con `fechaPorEntregar`:**
  - `diasRestantes = diffDias(fechaPorEntregar, fechaReferencia)` (positivo = días faltantes, negativo = días vencidos).
  - Si `diasRestantes < 0`:
    - `estadoPlazoCalculado = "RETRASADA"`
    - `diasAtraso = Math.abs(diasRestantes)`
  - Si `0 <= diasRestantes <= 2`:
    - `estadoPlazoCalculado = "POR_VENCER"`
    - `diasAtraso = 0`
  - Si `diasRestantes > 2`:
    - `estadoPlazoCalculado = "EN_PLAZO"`
    - `diasAtraso = 0`

---

## 5. Casos de Prueba Canónicos (Suite TDD)

- **TC-OT-01:** Lectura de hoja con fila 0 agrupada y fila 1 como cabecera real (`OT`, `Estado OT`, fechas).
- **TC-OT-02:** Descarte de fechas inválidas (`"0000-00-00 00:00:00"` $\rightarrow$ `""`) y normalización de timestamps (`"2026-10-09 15:36:49"` $\rightarrow$ `"2026-10-09"`).
- **TC-OT-03:** Regla de Garantía: OT `G.2352.1` con `Estado OT = "Liquidado/Facturado"` debe resultar en `esGarantia = true`, `estadoEfectivo = "En Garantía"`, `estadoOriginal = "Liquidado/Facturado"`, `macroEtapa = "GARANTIA"`.
- **TC-OT-04:** Regla de Garantía insensible a mayúsculas/espacios (`" g.2070.1 "` $\rightarrow$ `"G.2070.1"`, `esGarantia = true`).
- **TC-OT-05:** OT activa en reparación con `Fecha por Entregar` anterior a `fechaReferencia` $\rightarrow$ `estadoPlazoCalculado = "RETRASADA"` y `diasAtraso` exacto.
- **TC-OT-06:** OT activa en reparación con `Fecha por Entregar` dentro de los próximos 0 a 2 días $\rightarrow$ `estadoPlazoCalculado = "POR_VENCER"`.
- **TC-OT-07:** OT activa con `Fecha por Entregar` > 2 días a futuro $\rightarrow$ `estadoPlazoCalculado = "EN_PLAZO"` y `diasRestantes` exacto.
- **TC-OT-08:** OT activa sin `Fecha por Entregar` (ej. `Recibido`) $\rightarrow$ `estadoPlazoCalculado = "SIN_FECHA_ENTREGA"` y cálculo de `diasEnTaller`.
- **TC-OT-09:** OT en estado `"Completado"` con fecha de entrega pasada sin despacho $\rightarrow$ se considera cerrada (`estaCerrada = true`) y NO aparece como `"RETRASADA"` activa.
- **TC-OT-10:** OT cerrada (`Completado` o `Liquidado/Facturado`) con `Fecha de Despacho > Fecha por Entregar` $\rightarrow$ `"ENTREGADA_FUERA_FECHA"`; si `<=` $\rightarrow$ `"ENTREGADA_A_TIEMPO"`.
- **TC-OT-11:** Métricas gerenciales consolidadas (conteo de activas, retrasadas, por vencer, garantías, sin aprobación, OTD %).
- **TC-OT-12:** Integración real con `SEGUIMIENTO_OT.xlsx` (194 filas, las 8 OTs `G.*` forzadas a `"En Garantía"`).
- **TC-OT-13 [Kanban & Rango]:** Filtrado por rango de fechas (`INGRESO`, `ENTREGA`, `SOLAPAMIENTO`) y agrupación determinística en columnas Kanban por `MacroEtapaOT`.
- **TC-OT-14 [Gantt - Tramos e Intervalos]:** Cálculo de segmentos (`espera`, `compromiso`, `retraso`) con recorte proporcional (`leftPct`, `widthPct`) dentro de una ventana `[ventanaInicio, ventanaFin]`, incluyendo el caso borde donde `fechaAprobacion < fechaIngreso` en OTs de garantía.

---

## 6. Especificación de Vistas Kanban y Cronograma Gantt (v1.1.0)

### 6.1 Filtro Temporal Compartido
- `filtrarSeguimientosPorRango(items, fechaInicio, fechaFin, modo, fechaReferencia)`:
  - `INGRESO`: filtra donde `fechaIngreso` está en `[fechaInicio, fechaFin]`.
  - `ENTREGA`: filtra donde `fechaPorEntregar` está en `[fechaInicio, fechaFin]`.
  - `SOLAPAMIENTO`: filtra donde el intervalo activo `[otInicio, otFin]` de la OT se solapa con `[fechaInicio, fechaFin]`.

### 6.2 Cálculo de Barras Gantt (`calcularBarraGanttOt`)
- **Ventana Temporal:** Si el usuario no define fechas explícitas, se usa por defecto `[fechaReferencia - 15 días, fechaReferencia + 15 días]`.
- **Segmentos:**
  1. `espera` (Evaluación / Pre-aprobación): desde `fechaIngreso` hasta `fechaAprobacion` (solo si `fechaAprobacion >= fechaIngreso`), o hasta `fechaReferencia` si no tiene `fechaPorEntregar`.
  2. `compromiso` (Plazo acordado): desde `max(fechaIngreso, fechaAprobacion)` (o `fechaIngreso` si no hay aprobación válida; o `fechaPorEntregar` si es anterior en garantías reingresadas) hasta `fechaPorEntregar`.
  3. `retraso` (Desborde de plazo): si está `RETRASADA` o `ENTREGADA_FUERA_FECHA`, desde `fechaPorEntregar` hasta `fechaReferencia` (o fecha real de entrega).
- Cada segmento se recorta a `[ventanaInicio, ventanaFin]` calculando `leftPct` y `widthPct` sobre días inclusivos (`totalDias = diff(ventanaFin, ventanaInicio) + 1`).
