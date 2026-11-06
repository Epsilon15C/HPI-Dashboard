# ESPECIFICACIÓN TÉCNICA Y FUNCIONAL (SDD)
## Sistema de Conciliación y Dashboard de Abastecimiento por OT — HPI Manufacturing

- **Versión de la Especificación:** 1.3.0 (Normalización Canónica Numérica y Descarte de Movimientos de Almacén sin OT)
- **Metodología:** Spec-Driven Development (SDD) & Test-Driven Development (TDD)
- **Estado:** Congelado / Listo para Fase TDD
- **Compatibilidad Tecnológica:** 100% Agnóstico (Aplica a cualquier lenguaje de backend/frontend)

---

## 1. Alcance y Propósito del Sistema

El sistema tiene como objetivo automatizar la ingesta, limpieza, cruce relacional y análisis de tres fuentes de datos operativas en formato Excel:
1. `REPORTE_RQ.xlsx`: Requerimientos de taller solicitados para Órdenes de Trabajo (OT) o Centros de Costo (CC).
2. `REPORTE_OC.xlsx`: Órdenes de Compra generadas por el área de compras asociadas a dichas OTs/CCs.
3. `Reporte-Ingresos-detallado.xlsx`: Registro de kardex y movimientos de almacén (despacho de stock existente hacia las OTs).

A partir de estas fuentes, el sistema calcula de forma determinística la trazabilidad de abastecimiento por **OT** (a nivel macro) y por **SKU** (a nivel micro), evaluando la cobertura real como la **suma del stock entregado por almacén más las compras emitidas**, evitando falsos positivos de compras parciales.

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

### 2.3 Esquema `Reporte-Ingresos-detallado` (Salidas de Stock de Almacén)

| Nombre de Columna en Excel | Tipo Canónico | Obligatorio | Regla de Validación / Transformación |
| :--- | :--- | :---: | :--- |
| `MOVIMIENTO` | Texto | Sí | **Filtro obligatorio:** Procesar estrictamente filas donde `MOVIMIENTO == "Salida"`. Descartar `"Entrada"`, `"Ajuste"`, etc. |
| `NOTA INGRESO` | Texto | Sí | Contiene la referencia a la OT. Extraer código canónico mediante regex (ej. `"PARA OT - 2309"` o `"OT- 2309"` $\rightarrow$ `"OT-2309"`). Si no referencia una OT válida, descartar. |
| `SKU` | Texto | Sí | Código del material despachado. Normalizar mayúsculas y espacios. |
| `CANTIDAD` | Decimal ($\ge 0$) | Sí | Cantidad entregada desde almacén para la OT. |
| `FECHA DE MOVIMIENTO` | Fecha (YYYY-MM-DD) | No | Fecha en la que se realizó el vale de salida/despacho. |
| `N° DOCUMENTO` | Texto | No | Código del vale de salida (ej. `"REL-5505"`). |

---

## 3. Modelo de Entidades de Dominio (Domain Entities)

```
┌─────────────────────────┐   ┌─────────────────────────┐   ┌─────────────────────────┐
│    ItemRequerimiento    │   │    ItemOrdenCompra      │   │   ItemSalidaAlmacen     │
├─────────────────────────┤   ├─────────────────────────┤   ├─────────────────────────┤
│ id_rq: String           │   │ id_oc: String           │   │ id_documento: String    │
│ ot_cc: String           │   │ cc_ot: String           │   │ ot_extraida: String     │
│ sku: String             │   │ sku: String             │   │ sku: String             │
│ cantidad: Decimal       │   │ cantidad: Decimal       │   │ cantidad: Decimal       │
│ estado_rq: "Aceptado"   │   │ estado: Aprobado/Emitido│   │ movimiento: "Salida"    │
└────────────┬────────────┘   └────────────┬────────────┘   └────────────┬────────────┘
             │                             │                             │
             └─────────────────────────────┼─────────────────────────────┘
                                           │
                                           ▼
                        ┌─────────────────────────────────────┐
                        │       ItemConciliado (Por SKU)      │
                        ├─────────────────────────────────────┤
                        │ ot: String                          │
                        │ sku: String                         │
                        │ descripcion: String                 │
                        │ cantidad_solicitada: Decimal        │
                        │ cantidad_almacen: Decimal           │  <-- Stock existente
                        │ cantidad_comprada: Decimal          │  <-- Compra nueva
                        │ cantidad_atendida_total: Decimal    │  <-- Almacén + Compra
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
                        │ total_skus_atendidos_completos: Int │
                        │ total_skus_atendidos_parciales: Int │
                        │ total_skus_pendientes: Int          │
                        │ porcentaje_cobertura_items: Decimal │
                        │ estado_ot: EstadoOT                 │
                        │ items: List<ItemConciliado>         │
                        └─────────────────────────────────────┘
```

---

## 4. Algoritmos y Reglas Matemáticas de Conciliación (Actualizado)

### 4.1 Consolidación de Cantidades dentro de la OT
Dado un código de Orden de Trabajo $O$ y un material $S$ (SKU):

$$Qty_{solicitada}(O, S) = \sum_{r \in RQ_{aceptados}(O, S)} r.cantidad$$

$$Qty_{almacen}(O, S) = \sum_{a \in Almacen_{salidas}(O, S)} a.cantidad$$

$$Qty_{comprada}(O, S) = \sum_{c \in OC_{validas}(O, S)} c.cantidad$$

### 4.2 Cantidad Atendida Total y Saldo Pendiente
$$Qty_{atendida\_total}(O, S) = Qty_{almacen}(O, S) + Qty_{comprada}(O, S)$$

$$Saldo(O, S) = \max\Big(0, \; Qty_{solicitada}(O, S) - Qty_{atendida\_total}(O, S)\Big)$$

### 4.3 Clasificación del Estado de Cobertura del SKU (`EstadoCobertura`)
$$\text{Estado}(O, S) = \begin{cases} 
\text{"COMPLETO"}, & \text{si } Qty_{atendida\_total}(O, S) \ge Qty_{solicitada}(O, S) \\
\text{"PARCIAL"}, & \text{si } 0 < Qty_{atendida\_total}(O, S) < Qty_{solicitada}(O, S) \\
\text{"PENDIENTE"}, & \text{si } Qty_{atendida\_total}(O, S) == 0 
\end{cases}$$

---

## 5. Casos de Prueba Canónicos (Suite de Pruebas TDD)

* **TC-01 a TC-04:** Ingesta y filtrado de Requerimientos y Órdenes de Compra.
* **TC-05 a TC-11:** Consolidación por OT y SKU, cálculo de saldos y semáforos.
* **TC-12 a TC-14:** Semáforos de OT (`COMPLETA`, `EN PROCESO`, `SIN ATENCION`).
* **TC-15 a TC-16:** Filtros de fechas y montos multimoneda.
* **TC-17 [NUEVO - Atención Mixta Almacén + Compra]:**
  * Dado un requerimiento para la `OT-2309` con SKU `REP-100` y $Qty_{solicitada} = 20$.
  * Y un movimiento de salida de almacén para la `OT-2309` con $Qty_{almacen} = 4$.
  * Y una orden de compra para la `OT-2309` con $Qty_{comprada} = 16$.
  * Al conciliar, $Qty_{atendida\_total} = 20$, $\text{Saldo} = 0$ y el estado debe ser `"COMPLETO"`.
* **TC-18 [NUEVO - Ingesta de Almacén]:**
  * Al procesar filas de `Reporte-Ingresos-detallado`, filtrar solo filas con `MOVIMIENTO == "Salida"` y extraer correctamente la OT desde notas como `"PARA OT - 2309"` $\rightarrow$ `"OT-2309"`.
* **TC-19 [NUEVO - Normalización Tolerante a Variaciones Tipográficas]:**
  * Extracción y normalización resiliente de OT desde el campo libre `NOTA INGRESO` soportando errores de digitación (`"PORA OT-2032"`, `"OT 2325"`, `"O.T. 2325"`, `"OT: 2325"`, `"PARA STOCK Y 2361"` $\rightarrow$ `OT-XXXX`).
* **TC-20 [NUEVO - Descarte de Salidas sin OT en Almacén]:**
  * Movimientos de almacén que no contengan ningún número de OT (ej. `"CONTEO FISICO"`, `"ERROR DE CONTEO"`, `"PARA STOCK"`, notas vacías) se evalúan como OT vacía y son descartados del procesamiento de OTs.
* **TC-21 [NUEVO - Normalización Canónica por Identificador Numérico]:**
  * Toda referencia a una OT escrita puramente como número (`3454` en Almacén, `3454` en OC y `OT-3454` en RQ) se normaliza unívocamente al formato canónico `OT-3454` para garantizar el cruce perfecto entre las tres fuentes.
