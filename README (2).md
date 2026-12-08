# Mi Cervecería Nacional — Tienda en línea (Unidad 2)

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

## Relación con la Unidad 1

En la Unidad 1 el grupo implementó un ERP **Odoo 18** (en Docker, de forma local) para la misma empresa ficticia, con contabilidad ecuatoriana, ventas, compras e inventario. Para la Unidad 2, siguiendo las observaciones de la docente, el comercio electrónico se publicó como **aplicación web** en GitHub Pages, de modo que pueda probarse desde un enlace, y se mantuvieron los mismos procesos del ERP: clientes, productos y categorías, compras a proveedores que aumentan el stock, ventas que lo disminuyen y consulta de ventas.

## Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `docs/index.html` | Página de la tienda |
| `docs/js/db.js` | Base de datos: esquema SQL, datos de demostración y reglas de negocio (stock, importes, transacciones) |
| `docs/js/app.js` | Interfaz: parte del cliente y parte administrativa |
| `docs/css/styles.css` | Estilos |
| `docs/img/` | Imágenes de los productos (ver `LEEME.txt`) |
| `docs/vendor/` | sql.js (SQLite compilado para el navegador, licencia MIT) |

## Reglas de negocio

- No se puede agregar ni comprar más unidades que el stock disponible; se valida al agregar, al cambiar la cantidad y otra vez al pagar, dentro de una transacción.
- Máximo 24 unidades por producto en cada pedido.
- IVA 15 % por línea; envío a domicilio $3,50 (gratis desde $40); retiro en planta gratis.
- Cada venta descuenta el stock y registra una **salida** en el kardex; cada orden de compra recibida lo aumenta y registra una **entrada**.
- No se puede eliminar un cliente con ventas, una categoría con productos ni un producto con movimientos; se pueden desactivar.
- El pago es **SIMULADO** y se indica en el pago y en el comprobante.

## Componentes de terceros

- [sql.js](https://github.com/sql-js/sql.js) — SQLite para el navegador (MIT).

## Uso de IA generativa
Se utilizó **Claude (Anthropic)** para revisar el proyecto frente a las observaciones de la docente, generar el código de la aplicación web y redactar la documentación. El grupo publicó el sitio, realizó las pruebas, creó las imágenes y revisó el código y los textos.
