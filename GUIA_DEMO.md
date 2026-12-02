# Guía de demostración (máx. 5 minutos)

**Grupo 12 · 6SB** — Sistemas de Información Avanzada, Unidad 2

Antes de exponer: abrir Docker Desktop, ejecutar `docker compose up -d` en la carpeta del proyecto,
abrir http://localhost:8069/shop en una ventana **de incógnito** (cliente) y
http://localhost:8069/odoo en una ventana normal (administrador).

## Guion

| Tiempo | Quién | Qué mostrar | Requisito |
|---|---|---|---|
| 0:00–0:40 | Pincay Ordoñez Jonathan | Problema, modelo **B2C (D2C)** y continuidad con la Unidad 1 (mismo Odoo, inventario e IVA 15 %). | Defensa |
| 0:40–1:30 | Villacis Loor Jonathan | `/shop`: 11 productos, 3 categorías, precios y disponibilidad. Filtrar por *Cervezas artesanales*. Agregar **1 Rubia del Guayas Lager** y **1 Montañita IPA** → carrito con subtotal $4,25, IVA $0,64 y total $4,89. | RF-01/02/06 · P01 |
| 1:30–2:20 | Peñafiel Ortega Alex | Subir la Lager a 3 (total $8,92) y eliminarla (total $2,88). **Error controlado:** pedir 9 *Chimborazo Stout* (hay 5) → aviso y cantidad ajustada a 5. | RF-03/04/05 · P02–P04 |
| 2:20–3:30 | Granados Quiñonez Keryn | *Finalizar compra* → dejar un campo obligatorio vacío → error (P06). Completar con datos ficticios → *Retiro en planta* → aviso **PAGO SIMULADO** → método *Demostración* (tarjeta `4242 4242 4242 4242`) → constancia **S000XX**. `/consulta-pedido` con número + correo. | RF-07/08 · P05/P06 |
| 3:30–4:30 | Sanchez Barreto Michaelt | En el ERP: *Ventas › Órdenes › Pedidos tienda en línea* (franja PAGO SIMULADO) y *Ventas › Reportes › Indicadores tienda (KPI)*: pedidos por canal y ticket promedio. | RF-08 · BI |
| 4:30–5:00 | Pincay Ordoñez Jonathan | Controles de riesgo (stock insuficiente, alteración de valores) y cierre. | Defensa |

## Datos útiles para la demo

| Producto | Stock inicial | Uso en la demo |
|---|---|---|
| Chimborazo Stout 330 ml | 5 | Error de stock: pedir 9 |
| Caja 12 Montañita IPA | 8 | Alternativa si la Stout se agotó: pedir 10 |
| Malecón Pilsner 330 ml | 0 | Se muestra *Agotado* |

- Cada compra confirmada descuenta stock y crea un nuevo número de pedido (S00005, S00006…).
- Use siempre datos **ficticios** (nombre, correo, dirección); no use correos ni tarjetas reales.
- No muestre contraseñas en pantalla.

## Matriz de pruebas (resultados del informe)

| Prueba | Esperado | Obtenido | Estado |
|---|---|---|---|
| P01 Agregar productos | Carrito actualizado | Lager $1,75 + IPA $2,50: subtotal $4,25, IVA $0,64, total $4,89 | Cumple |
| P02 Modificar cantidad | Total recalculado | Lager 1→3: subtotal $7,75, IVA $1,17, total $8,92 | Cumple |
| P03 Eliminar artículo | Total disminuye | Sin la Lager: total $2,88 | Cumple |
| P04 Exceso de stock | Operación bloqueada | Pidió 9 Stout, hay 5: se agregan 5 con advertencia | Cumple |
| P05 Pedido válido | ID y registro | Constancia S00004 ($2,01), confirmado y consultable | Cumple |
| P06 Campo vacío | Error informado | Campo obligatorio vacío: «Completa este campo», no avanza | Cumple |

## Indicadores (con los pedidos de prueba del informe)
- **Pedidos por canal:** tienda en línea 2 · venta interna 2 · total 4.
- **Ticket promedio:** tienda $2,45 · venta interna $85,51 · global $43,98.
