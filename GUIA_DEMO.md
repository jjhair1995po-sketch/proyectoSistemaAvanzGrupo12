# Guía de demostración (máx. 5 minutos) y evidencias para el informe

Antes de exponer: `docker compose up -d`, abrir http://localhost:8069/shop en una ventana
**de incógnito** (cliente) y el ERP en otra ventana normal (admin).

## Guion sugerido

| Tiempo | Quién | Qué mostrar | Requisito |
|---|---|---|---|
| 0:00–0:40 | Integrante 1 | Problema, modelo **B2C**, continuidad con la Unidad 1 (mismo Odoo, inventario e IVA). | Defensa |
| 0:40–1:20 | Integrante 2 | `/shop`: 3 categorías, precios y disponibilidad. Filtrar por *Cervezas artesanales*. | RF-01 |
| 1:20–2:10 | Integrante 2 | Agregar **2× Rubia del Guayas Lager** y **1× Montañita IPA** → carrito con subtotal, IVA y total. Cambiar Lager a 4 (total sube). Eliminar IPA (total baja). | RF-02/03/04/06 · P01–P03 |
| 2:10–2:50 | Integrante 3 | **Error controlado:** pedir 9 *Chimborazo Stout* (stock 5) → aviso y cantidad ajustada a 5. Mostrar *Malecón Pilsner* agotada. | RF-05 · P04 |
| 2:50–3:40 | Integrante 3 | Checkout: dejar el **correo vacío** → error (P06). Completarlo → envío *Retiro en planta* → pago **SIMULADO** (Demo, 4242…). Constancia **S000XX**. | RF-07 · P05/P06 |
| 3:40–4:30 | Integrante 4 | `/consulta-pedido` con número + correo. En el ERP: *Pedidos tienda en línea* (banner PAGO SIMULADO) y *Indicadores tienda (KPI)*. | RF-08 · BI |
| 4:30–5:00 | Integrante 1 | Controles de riesgo (stock, alteración de valores) y cierre. | Defensa |

## Capturas para el informe (sección 6) — tómenlas en SU instalación

| Figura | Pantalla | Cómo llegar |
|---|---|---|
| Figura 1 | Catálogo con categorías y precios | `/shop` |
| Figura 2 | Carrito con artículos agregados | Agregar Lager + IPA → icono del carrito |
| Figura 3 | Actualización de cantidades y total | Cambiar Lager de 2 a 4 en el carrito |
| Figura 4 | Eliminación de un producto | Botón *Eliminar* en la IPA |
| Figura 5 | Validación de error (stock o formulario) | 9 Stout → aviso; o correo vacío en el checkout |
| Figura 6 | Pedido confirmado y registro consultable | Constancia S000XX + `/consulta-pedido` o el pedido en el ERP |
| Extra | Indicadores (pedidos por canal, ticket promedio) | Ventas › Informes › Indicadores tienda (KPI) |
| Extra | Pruebas automáticas en verde | Salida de `--test-tags=/cerveceria_ecommerce` |

## Matriz de pruebas (sección 7) — resultados obtenidos en la prueba del módulo

| Prueba | Esperado | Obtenido | Estado |
|---|---|---|---|
| P01 Agregar productos | Carrito actualizado | 2 Lager ($3,50) + 1 IPA ($2,50): subtotal $6,00, IVA $0,91, total $6,91 | Cumple |
| P02 Modificar cantidad | Total recalculado | Lager 2→5: subtotal $11,25 | Cumple |
| P03 Eliminar artículo | Total disminuye | Sin IPA: subtotal $3,50 | Cumple |
| P04 Exceso de stock | Operación bloqueada/ajustada | Aviso de stock insuficiente (pidió 9, hay 5); cantidad ajustada a 5; Pilsner agotada no se agrega | Cumple |
| P05 Pedido válido | ID y registro | Constancia S000XX, estado *Confirmado*, visible en /consulta-pedido y en KPI | Cumple |
| P06 Campo vacío | Error informado | Sin correo: formulario marca el campo y el servidor lo rechaza; no avanza al pago | Cumple |

(Ajusten los números de pedido y montos a los que obtengan en su propia demostración.)

## Indicadores (sección 9)
- **Pedidos por canal** = número de pedidos confirmados agrupados por *Tienda en línea* / *Venta interna*.
- **Ticket promedio** = importe total confirmado / número de pedidos.
Ejemplo con 1 pedido de prueba: 1 pedido en tienda, ticket promedio $6,91.
