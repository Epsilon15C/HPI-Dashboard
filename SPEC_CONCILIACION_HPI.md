# ESPECIFICACIÓN TÉCNICA Y FUNCIONAL (SDD)
## Sistema de Conciliación y Dashboard de Abastecimiento por OT — HPI Manufacturing

- **Versión de la Especificación:** 1.0.0
- **Metodología:** Spec-Driven Development (SDD) & Test-Driven Development (TDD)
- **Estado:** Congelado / Listo para Fase TDD
- **Compatibilidad Tecnológica:** 100% Agnóstico (Aplica a cualquier lenguaje de backend/frontend)

---

## 1. Alcance y Propósito del Sistema

El sistema tiene como objetivo automatizar la ingesta, limpieza, cruce relacional y análisis de dos fuentes de datos operativas en formato Excel:
1. `REPORTE_RQ.xlsx`: Requerimientos de taller solicitados para Órdenes de Trabajo (OT) o Centros de Costo (CC).
2. `REPORTE_OC.xlsx`: Órdenes de Compra generadas por el área de compras asociadas a dichas OTs/CCs.

A partir de estas fuentes, el sistema calcula de forma determinística la trazabilidad de abastecimiento por **OT** (a nivel macro) y por **SKU** (a nivel micro), exponiendo los resultados para vistas gerenciales y operativas.

---

## 2. Contrato de Datos de Entrada (Input Schemas)

### 2.1 Esquema `REPORTE_RQ` (Requerimientos)

| Nombre de Columna en Excel | Tipo Canónico | Obligatorio | Regla de Validación / Transformación |
| :--- | :--- | :---: | :--- |
| `N° DE RQ` | Entero / Texto | Sí | Identificador único del requerimiento. Limpiar espacios. |
| `FECHA DE RQ` | Fecha (YYYY-MM-DD) | Sí | Parsear formatos comunes (`DD/MM/YYYY`, `YYYY-MM-DD`). |
| `FECHA DE APROBACIÓN` | Fecha / Hora | No | Usado para métricas de tiempos de ciclo (Lead Time). |
| `CLIENTE` | Texto | No | Nombre del cliente asociado a la OT. |
| `AREA` | Texto | No | Área solicitante (ej. "Operaciones", "Mantenimiento"). |
| `SOLICITANTE` | Texto | No | Nombre de la persona que genera el requerimiento. |
| `ESTADO RQ` | Texto | Sí | **Filtro obligatorio:** Procesar únicamente cuando el valor normalizado sea `"Aceptado"`. Descartar `"Anulado"`, `"Emitido"`, etc. |
| `UNIDAD DE NEGOCIO` | Texto | No | Clasificación de negocio (ej. "Hidráulica"). |
| `OT / CC` | Texto | Sí | **Llave Primaria de Agrupación.** Normalizar: pasar a mayúsculas y quitar espacios en extremos (ej. `" OT-1659 "` $\rightarrow$ `"OT-1659"`). |
| `SKU` | Texto | Sí | **Llave Secundaria de Trazabilidad.** Código único de parte/material. Normalizar espacios. |
| `DESCRIPCIÓN DEL ITEM` | Texto | Sí | Descripción legible del ítem solicitado. |
| `CANTIDAD` | Decimal ($\ge 0$) | Sí | Cantidad solicitada. Si es nulo o menor a 0, registrar error o imputar 0. |
| `ORDEN COMPRA` | Cualquier tipo | **Ignorar** | **Regla explícita:** Descartar esta columna durante la ingesta. No debe usarse para conciliar compras. |

---

### 2.2 Esquema `REPORTE_OC` (Órdenes de Compra)

| Nombre de Columna en Excel | Tipo Canónico | Obligatorio | Regla de Validación / Transformación |
| :--- | :--- | :---: | :--- |
| `N° DE OC` | Entero / Texto | Sí | Identificador de la Orden de Compra. |
| `FECHA DE EMISIÓN` | Fecha (YYYY-MM-DD) | Sí | Fecha base para el rango temporal de compras. |
| `FECHA DE APROBACIÓN` | Fecha / Hora | No | Fecha en la que la OC fue autorizada. |
| `ESTADO` | Texto | Sí | **Filtro obligatorio:** Procesar únicamente registros cuyo estado normalizado pertenezca a `["Aprobado", "Emitido"]`. Descartar `"Anulado"`. |
| `CC / OT` | Texto | Sí | **Llave Primaria de Agrupación.** Normalizar: mayúsculas y sin espacios (ej. `"OT-1659"`). |
| `SKU` | Texto | Sí | **Llave Secundaria de Trazabilidad.** Código del material comprado. |
| `ARTICULO` | Texto | Sí | Descripción del ítem comprado según proveedor/catálogo. |
| `CANTIDAD` | Decimal ($\ge 0$) | Sí | Cantidad comprada en la orden. |
| `UM` | Texto | No | Unidad de medida (ej. "UND", "PZA", "KG"). |
| `PRECIO` | Decimal ($\ge 0$) | No | Precio unitario del ítem. |
| `MONEDA` | Texto | No | Moneda de compra. Normalizar a valores estándar: `"SOLES"` o `"DOLARES"`. |
| `PROVEEDOR` | Texto | No | Razón social del proveedor. |
| `COMPRADOR` | Texto | No | Responsable de compras que emitió la OC. |
| `REQUERIMIENTO / SOLPED`| Entero / Texto | No | Número de RQ de referencia si existe. |

---

## 3. Modelo de Entidades de Dominio (Domain Entities)

Independientemente del lenguaje de programación a utilizar, el núcleo debe instanciar las siguientes entidades inmutables o estructuras de datos:

```
┌─────────────────────────┐           ┌─────────────────────────┐
│    ItemRequerimiento    │           │    ItemOrdenCompra      │
├─────────────────────────┤           ├─────────────────────────┤
│ id_rq: String           │           │ id_oc: String           │
│ ot_cc: String           │           │ cc_ot: String           │
│ sku: String             │           │ sku: String             │
│ descripcion: String     │           │ articulo: String        │
│ cantidad: Decimal       │           │ cantidad: Decimal       │
│ fecha_rq: Date          │           │ fecha_emision: Date     │
│ solicitante: String     │           │ proveedor: String       │
│ estado_rq: String       │           │ precio: Decimal         │
└────────────┬────────────┘           │ moneda: String          │
             │                        │ estado_oc: String       │
             │                        └────────────┬────────────┘
             │                                     │
             └──────────────────┬──────────────────┘
                                │
                                ▼
             ┌─────────────────────────────────────┐
             │       ItemConciliado (Por SKU)      │
             ├─────────────────────────────────────┤
             │ ot: String                          │
             │ sku: String                         │
             │ descripcion: String                 │
             │ cantidad_solicitada: Decimal        │
             │ cantidad_comprada: Decimal          │
             │ saldo_pendiente: Decimal            │
             │ estado_cobertura: EstadoCobertura   │
             │ ordenes_compra_asociadas: List<OC>  │
             └──────────────────┬──────────────────┘
                                │
                                ▼
             ┌─────────────────────────────────────┐
             │         BalanceOT (Por OT)          │
             ├─────────────────────────────────────┤
             │ codigo_ot: String                   │
             │ total_skus_requeridos: Int          │
             │ total_skus_atendidos_total: Int     │
             │ total_skus_atendidos_parcial: Int   │
             │ total_skus_pendientes: Int          │
             │ porcentaje_cobertura_items: Decimal │
             │ estado_ot: EstadoOT                 │
             │ items: List<ItemConciliado>         │
             └─────────────────────────────────────┘
```

---

## 4. Algoritmos y Reglas Matemáticas de Conciliación

### 4.1 Agrupación de Cantidades dentro de una misma OT
Dado un código de Orden de Trabajo $O$ y un material $S$ (SKU):

$$Qty_{solicitada}(O, S) = \sum_{r \in RQ_{aceptados}(O, S)} r.cantidad$$

$$Qty_{comprada}(O, S) = \sum_{c \in OC_{validas}(O, S)} c.cantidad$$

### 4.2 Cálculo del Saldo Pendiente
$$\text{Saldo}(O, S) = \max\Big(0, \; Qty_{solicitada}(O, S) - Qty_{comprada}(O, S)\Big)$$

### 4.3 Clasificación del Estado de Cobertura del SKU (`EstadoCobertura`)
Para cada SKU $S$ en la OT $O$:

$$\text{Estado}(O, S) = \begin{cases} 
\text{"COMPLETO"}, & \text{si } Qty_{comprada}(O, S) \ge Qty_{solicitada}(O, S) \\
\text{"PARCIAL"}, & \text{si } 0 < Qty_{comprada}(O, S) < Qty_{solicitada}(O, S) \\
\text{"PENDIENTE"}, & \text{si } Qty_{comprada}(O, S) == 0 
\end{cases}$$

> **Nota para compras no planificadas (Directas):** Si existe un SKU con $Qty_{comprada} > 0$ en la OT pero con $Qty_{solicitada} == 0$, su estado se clasificará como `"COMPRA DIRECTA / EXTRA"`.

### 4.4 Indicadores a Nivel de OT
1. **Porcentaje de Cobertura por Ítems (% SKUs Atendidos Completos):**
   $$\% \text{Cobertura Ítems}(O) = \left( \frac{\text{Conteo de SKUs con Estado COMPLETO}}{\text{Total de SKUs Requeridos}} \right) \times 100$$

2. **Estado Operativo Global de la OT (`EstadoOT`):**
   * 🟢 **COMPLETA:** $100\%$ de los SKUs requeridos tienen estado `"COMPLETO"`.
   * 🟡 **EN PROCESO:** Al menos 1 SKU tiene estado `"COMPLETO"` o `"PARCIAL"`, pero aún existen SKUs `"PENDIENTES"` o con saldo $> 0$.
   * 🔴 **SIN ATENCIÓN (CRÍTICA):** El $100\%$ de los SKUs requeridos tienen estado `"PENDIENTE"` ($Qty_{comprada} = 0$).

---

## 5. Casos de Prueba Canónicos (Suite de Pruebas TDD)

La suite de pruebas automatizadas debe validar exhaustivamente los siguientes escenarios:

### Grupo 1: Ingesta y Limpieza de Datos
* **TC-01 [Filtro RQ]:** Al procesar filas de RQ con estados `"Aceptado"`, `"Anulado"` y `"Emitido"`, únicamente las filas con `"Aceptado"` deben estar presentes en el conjunto filtrado.
* **TC-02 [Ignorar Columna RQ]:** El cargador no debe procesar ni depender de los valores de la columna `"ORDEN COMPRA"` de `REPORTE_RQ`.
* **TC-03 [Filtro OC]:** Al procesar filas de OC con estados `"Aprobado"`, `"Emitido"` y `"Anulado"`, se deben incluir `"Aprobado"` y `"Emitido"`, y excluir completamente `"Anulado"`.
* **TC-04 [Normalización]:** Claves con espacios en blanco o minúsculas (ej. `" ot-1659 "` vs `"OT-1659"`) deben coincidir correctamente tras la normalización.

### Grupo 2: Conciliación por OT y SKU
* **TC-05 [Consolidación Múltiple RQ]:** Si en la OT-100 existen 2 solicitudes del SKU `HPI-01` (una por 3 unidades y otra por 2 unidades), la cantidad solicitada total debe ser exactamente 5.
* **TC-06 [Consolidación Múltiple OC (Entregas Parciales)]:** Si para la OT-100 y SKU `HPI-01` existen 2 órdenes de compra (una por 2 unidades y otra por 3 unidades), la cantidad comprada total debe ser exactamente 5.
* **TC-07 [SKU Completo]:** Con $Qty_{solicitada} = 4$ y $Qty_{comprada} = 4$, el saldo debe ser $0$ y el estado `"COMPLETO"`.
* **TC-08 [SKU Parcial]:** Con $Qty_{solicitada} = 10$ y $Qty_{comprada} = 6$, el saldo debe ser $4$ y el estado `"PARCIAL"`.
* **TC-09 [SKU Pendiente (Sin OC)]:** Con $Qty_{solicitada} = 5$ y $Qty_{comprada} = 0$, el saldo debe ser $5$ y el estado `"PENDIENTE"`.
* **TC-10 [Sobreatención]:** Con $Qty_{solicitada} = 2$ y $Qty_{comprada} = 3$, el saldo pendiente debe ser $0$ (o indicar excedente de $+1$) y el estado clasificarse como `"COMPLETO"`.
* **TC-11 [Compra Directa]:** Si una OC referencia a la OT-100 con SKU `HPI-99` pero dicho SKU no tiene RQ previo, no debe provocar un error; debe reportarse como `"COMPRA DIRECTA"`.

### Grupo 3: Agregación de Métricas de la OT
* **TC-12 [Semáforo OT Completa]:** Si una OT tiene 5 SKUs requeridos y los 5 están `"COMPLETO"`, la OT debe tener estado `"COMPLETA"` y cobertura $100\%$.
* **TC-13 [Semáforo OT En Proceso]:** Si una OT tiene 4 SKUs (2 completos, 1 parcial, 1 pendiente), el estado de la OT debe ser `"EN PROCESO"` y cobertura $50\%$.
* **TC-14 [Semáforo OT Crítica]:** Si una OT tiene 3 SKUs y ninguno tiene OC, el estado debe ser `"SIN ATENCIÓN"` y cobertura $0\%$.

### Grupo 4: Métricas Gerenciales por Rango de Fechas
* **TC-15 [Filtro Temporal]:** Al aplicar un filtro de fechas del `2026-01-01` al `2026-01-31`, solo se deben contabilizar RQs y OCs cuyas fechas estén contenidas en dicho intervalo inclusivo.
* **TC-16 [Monto Comprometido Multimoneda]:** La suma de montos valorizados debe totalizarse de manera separada: Total Soles (PEN) y Total Dólares (USD), sin mezclarse en una sola cifra.

---

## 6. Salida de la Especificación hacia la Fase TDD

Una vez aprobada esta especificación:
1. Se define el stack tecnológico o lenguaje objetivo.
2. Se escriben las pruebas del Grupo 1 al Grupo 4 en el ejecutor de pruebas correspondiente (**Fase RED**).
3. Se implementan los modelos y funciones hasta que el 100% de las pruebas estén en verde (**Fase GREEN**).
4. Se procede a montar la interfaz gráfica o API sobre el motor ya certificado (**Fase UI**).
