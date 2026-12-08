# Mi Cervecería Nacional — ERP Odoo 18 + Tienda en línea (Unidad 2)

**Asignatura:** Sistemas de Información Avanzada · Universidad Agraria del Ecuador
**Paralelo / grupo:** 6SB / Grupo N.º 12

| Integrante | Rol |
|---|---|
| Pincay Ordoñez Jonathan | Coordinador y analista de negocio |
| Villacis Loor Jonathan | Desarrollador de catálogo y datos |
| Peñafiel Ortega Alex | Desarrollador de lógica del carrito y seguridad |
| Granados Quiñonez Keryn | Desarrollador de checkout, pago y consulta |
| Sanchez Barreto Michaelt | Responsable de pruebas, BI e infraestructura |

> ⚠️ **Todos los datos son ficticios y el pago es SIMULADO.** No se procesan pagos reales
> ni se usan datos personales reales. Proyecto académico.

## 🌐 Tienda en línea (enlace para probar)

**https://jjhair1995po-sketch.github.io/proyectoSistemaAvanzGrupo12/**

Aplicación web de comercio electrónico publicada con GitHub Pages (carpeta `docs/`). Funciona en cualquier navegador sin instalar nada.

| Cuenta de demostración | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@cerveceria.test` | `admin123` |
| Cliente de ejemplo | `maria.torres@example.com` | `cliente123` |

O cree su propia cuenta en **Crear cuenta** (cédula de prueba válida: `0912345675`).

### Qué incluye

| Parte del cliente | Parte administrativa |
|---|---|
| Inicio con los pasos para comprar | Panel: ventas de hoy, ticket promedio, ventas de 7 días, alertas de stock |
| Registro (cédula validada, datos y contraseña) e inicio de sesión | **Clientes**: crear, editar, desactivar y eliminar |
| Catálogo con categorías, búsqueda y existencias | **Productos** (con imagen) y **Categorías**: crear, editar, eliminar |
| Carrito: cambiar cantidades, eliminar, validación de stock | **Compras**: orden de compra → «Recibir» → el stock **aumenta** |
| Checkout con entrega y **pago SIMULADO** | **Inventario**: existencias y kardex de entradas/salidas |
| Comprobante de venta (imprimible) y «Mis compras» | **Ventas**: filtro por día/rango, detalle, anulación, exportar CSV (Power BI) |
| | **Base de datos**: tablas, relaciones, esquema y consultas SQL |

### Base de datos
Base relacional **SQLite** (sql.js) con 10 tablas relacionadas: `clientes`, `usuarios`, `categorias`, `productos`, `proveedores`, `compras`, `detalle_compra`, `ventas`, `detalle_venta` y `movimientos_inventario`. Usa claves primarias y foráneas, restricciones `UNIQUE` y `CHECK (stock >= 0)` y transacciones en cada venta y compra. Contraseñas guardadas con hash SHA-256 y sal.

> **Limitación (explicada con honestidad):** para poder publicarse gratis en GitHub Pages, la base de datos se ejecuta **dentro del navegador** y se guarda en su almacenamiento local. Cada navegador tiene su propia copia: los clientes y ventas creados en una computadora no aparecen en otra. Para la demostración, la compra y la revisión administrativa se hacen en el mismo navegador. En producción, la misma base de datos se movería a un servidor. El botón **Base de datos › Restablecer datos de demostración** vuelve a los datos iniciales.

### Publicar o actualizar el enlace
1. Subir la carpeta `docs/` al repositorio (rama `main`).
2. **Settings › Pages › Build and deployment › Source: Deploy from a branch › Branch: `main` / carpeta `/docs` › Save.**
3. Esperar 1–2 minutos y abrir el enlace de arriba.

Las imágenes de los productos están en `docs/img/` (ver `docs/img/LEEME.txt`).

---

## ERP Odoo (versión local de las Unidades 1 y 2)

## 1. Descripción

| Unidad | Qué se hizo |
|---|---|
| **Unidad 1** | ERP Odoo 18 en Docker para una cervecería ecuatoriana ficticia: localización contable de Ecuador (`l10n_ec`), ventas, compras, inventario, RR. HH., nómina y reportes financieros. |
| **Unidad 2** | Módulo propio **`cerveceria_ecommerce`**: canal de pedidos digitales **B2C (D2C)** con catálogo, carrito, checkout con **pago SIMULADO**, consulta del pedido e indicadores. |

**Flujo demostrable:**
`CATÁLOGO (/shop) → SELECCIÓN → CARRITO → REVISIÓN DE CANTIDADES Y TOTALES → CONFIRMACIÓN SIMULADA → REGISTRO DEL PEDIDO (/consulta-pedido y ERP)`

### Qué se reutilizó de la Unidad 1
- La **misma base de datos y empresa** (Mi Cervecería Nacional, Ecuador).
- **Inventario** (`stock`): el carrito valida contra el stock real del almacén.
- **Contabilidad ecuatoriana** (`l10n_ec`): IVA 15 % aplicado a cada producto.
- **Ventas** (`sale_management`): cada compra web es un pedido de venta del ERP, con su número `S000XX`.

### Qué se construyó en la Unidad 2 (`addons/cerveceria_ecommerce`)
| Archivo | Función |
|---|---|
| `data/product_data.xml`, `data/product_public_category_data.xml` | Catálogo: 11 productos ficticios en 3 categorías (precio, código, imagen). |
| `hooks.py` | Stock inicial ficticio (hay un producto con stock bajo y uno agotado para la demo). |
| `models/product_template.py` | Asigna el IVA 15 % de `l10n_ec` a los productos. |
| `models/sale_order.py` | **Validaciones en el servidor**: máximo de unidades por producto, restricción de cantidades inválidas y campo `pago_simulado`. |
| `data/delivery_data.xml` | Reglas de envío: retiro en planta $0; envío a domicilio $3,50 (gratis desde $40). |
| `data/payment_provider_data.xml` | Proveedor de pago de **pruebas** (Demo) activado; pago exprés desactivado. |
| `views/website_sale_templates.xml` | Aviso “PAGO SIMULADO” en el pago y **constancia con número de pedido**. |
| `controllers/main.py`, `views/consulta_pedido_templates.xml` | Página pública **/consulta-pedido** (número + correo). |
| `models/kpi_tienda.py`, `views/kpi_tienda_views.xml` | Indicadores: **pedidos por canal** y **ticket promedio**. |
| `views/sale_order_views.xml` | Menú *Ventas › Órdenes › Pedidos tienda en línea* y banner de pago simulado en el pedido. |
| `tests/` | Pruebas automáticas P01–P06 + controles (10 pruebas). |

## 2. Requisitos
- Docker Desktop (Windows/Mac) o Docker + Docker Compose (Linux).
- ~4 GB de RAM libres. Puerto 8069 libre.

## 3. Instalación y ejecución

Abra una terminal **dentro de la carpeta del proyecto** (la que contiene `docker-compose.yml`).

```bash
# 1) Configurar credenciales (el archivo .env NO se sube al repositorio)
cp .env.example .env          # en Windows (cmd): copy .env.example .env

# 2) Construir la imagen y arrancar
docker compose up -d --build
```

Luego elija **una** de estas dos opciones para crear la base de datos `beer`:

### Opción A – Instalar desde cero (unos 10 minutos)
```bash
# Base de la Unidad 1
docker compose run --rm web odoo -d beer --without-demo=all --load-language=es_EC --stop-after-init -i setup_ec,l10n_ec,sale_management,purchase,account,stock,hr_expense,hr,contacts,fleet,hr_attendance,point_of_sale,web_responsive,account_asset_management,account_financial_report,account_usability,date_range,report_xlsx,report_xlsx_helper,om_hr_payroll

# Módulo de la Unidad 2 (debe ir después: el IVA 15 % lo crea l10n_ec al final de su instalación)
docker compose run --rm web odoo -d beer --stop-after-init -i cerveceria_ecommerce

docker compose restart web
```

### Opción B – Restaurar la base preparada por el grupo
Con el respaldo `beer_unidad1_unidad2.zip` (se entrega aparte; no está en el repositorio):
1. Abrir http://localhost:8069/web/database/manager → **Restore Database** (enlace *or restore a database*).
2. Master Password: `admin` · Archivo: `beer_unidad1_unidad2.zip` · Nombre: **`beer`** · marcar **This database was moved** → Continue.
3. `docker compose restart web`

> No use **Create Database** en esa pantalla: crearía una base vacía.

### Direcciones

| Qué | Dirección |
|---|---|
| Tienda (catálogo) | http://localhost:8069/shop |
| Consultar pedido | http://localhost:8069/consulta-pedido |
| ERP (backend) | http://localhost:8069/odoo — usuario `admin`, clave `admin` (cámbiela en Ajustes › Usuarios) |
| Pedidos web | Ventas › Órdenes › **Pedidos tienda en línea** |
| Indicadores | Ventas › Reportes › **Indicadores tienda (KPI)** |

**Pago de prueba:** en el paso de pago elija *Demostración*, escriba un número ficticio (p. ej. `4242 4242 4242 4242`) y deje el estado *Exitoso*.

### Uso diario
```bash
docker compose up -d      # encender
docker compose down       # apagar (NO use "down -v": borra la base de datos)
```

## 4. Pruebas automáticas

```bash
docker compose run --rm web odoo -d beer --stop-after-init -u cerveceria_ecommerce --test-tags=/cerveceria_ecommerce
```
Resultado esperado al final del log: `0 failed, 0 error(s) of 10 tests`.

| Código | Prueba | Dónde |
|---|---|---|
| P01 | Agregar dos artículos diferentes (importes e IVA coherentes) | `test_carrito.py::test_p01…` |
| P02 | Cambiar la cantidad → subtotal y total recalculados | `test_p02…` |
| P03 | Eliminar un artículo → desaparece y el total baja | `test_p03…` |
| P04 | Pedir más que el stock → se ajusta con mensaje; agotado no se agrega; si el stock baja antes de pagar, se bloquea | `test_p04…`, `test_p04b…` |
| P05 | Confirmar pedido válido → número `S000XX`, registro y KPI | `test_p05…`, `test_flujo_web.py` |
| P06 | Dato obligatorio vacío → error y no avanza | `test_flujo_web.py` |
| Controles | Máximo 24 unidades por producto; cantidades ≤ 0 o > máximo rechazadas por el servidor | `test_control_…` |

## 5. Reglas de negocio y controles de riesgo

| Riesgo | Control (verificable) |
|---|---|
| **Stock insuficiente** | El servidor ajusta la cantidad al stock disponible al agregar al carrito y vuelve a verificar antes del pago (`website_sale_stock`). |
| **Alteración de valores** | El navegador solo envía *producto + cantidad*; precio, IVA y total los calcula el servidor. Al pagar, Odoo rechaza el pago si el importe no coincide con el total del pedido. |
| **Cantidades inválidas / desproporcionadas** | `models/sale_order.py`: máximo configurable (24) y `@api.constrains` que rechaza cantidades ≤ 0 aun por API. |
| **Pedido duplicado** | Un pedido confirmado ya no puede modificarse; el carrito se vacía y una nueva compra genera otro número. |
| **Fraude con comprobantes** | El pago es explícitamente SIMULADO en la página, en la constancia y en el ERP (`pago_simulado`). |
| **Privacidad** | /consulta-pedido exige número **y** correo, muestra solo el primer nombre y no expone dirección ni pagos. |

**Cálculo del importe:** `subtotal línea = precio × cantidad`; `IVA = 15 % por línea`; `envío` según el método; `total = subtotal + IVA + envío`.

## 6. Componentes de terceros (no son autoría del grupo)

| Módulo | Autor | Licencia |
|---|---|---|
| Odoo 18 Community (imagen `odoo:18.0`) | Odoo S.A. | LGPL-3 |
| `account_asset_management`, `account_dashboard_banner`, `account_financial_report`, `account_usability`, `date_range`, `report_xlsx`, `report_xlsx_helper`, `web_responsive` | Odoo Community Association (OCA) y colaboradores | AGPL-3 / LGPL-3 |
| `om_hr_payroll` | Odoo Mates | LGPL-3 |

Autoría del grupo: `addons/cerveceria_ecommerce` y `addons/setup_ec`, además de la configuración de Docker.

## 7. Uso de IA generativa
Se utilizó **Claude (Anthropic)** para revisar el proyecto frente a la guía, generar el código del módulo `cerveceria_ecommerce` y sus pruebas, corregir la configuración de Docker y el README, y redactar un borrador del informe. El grupo instaló y ejecutó el sistema, realizó las pruebas, tomó las capturas y revisó el código y la documentación.
