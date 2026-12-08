/* =====================================================================
   Capa de datos — Mi Cervecería Nacional (proyecto académico)
   Base de datos relacional SQLite (sql.js) que se ejecuta en el navegador
   y se guarda en el almacenamiento local (localStorage).
   Todas las reglas de negocio (stock, importes, estados) se validan aquí.
   ===================================================================== */
const DB_KEY = 'mcn_db_v1';
const IVA = 0.15;
const MAX_UNIDADES = 24;
const ENVIO_DOMICILIO = 3.5;
const ENVIO_GRATIS_DESDE = 40;

let SQL = null;
let db = null;

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS clientes (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  identificacion  TEXT    NOT NULL UNIQUE,
  nombres         TEXT    NOT NULL,
  apellidos       TEXT    NOT NULL,
  email           TEXT    NOT NULL UNIQUE,
  telefono        TEXT,
  direccion       TEXT,
  ciudad          TEXT,
  fecha_registro  TEXT    NOT NULL,
  activo          INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS usuarios (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  salt           TEXT NOT NULL,
  rol            TEXT NOT NULL CHECK (rol IN ('admin','cliente')),
  cliente_id     INTEGER REFERENCES clientes(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS categorias (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre       TEXT NOT NULL UNIQUE,
  descripcion  TEXT,
  activo       INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS productos (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo        TEXT    NOT NULL UNIQUE,
  nombre        TEXT    NOT NULL,
  descripcion   TEXT,
  categoria_id  INTEGER NOT NULL REFERENCES categorias(id),
  precio        REAL    NOT NULL CHECK (precio >= 0),
  costo         REAL    NOT NULL DEFAULT 0 CHECK (costo >= 0),
  stock         INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo  INTEGER NOT NULL DEFAULT 5,
  imagen        TEXT,
  activo        INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS proveedores (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ruc       TEXT NOT NULL UNIQUE,
  nombre    TEXT NOT NULL,
  telefono  TEXT,
  email     TEXT
);

CREATE TABLE IF NOT EXISTS compras (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  numero        TEXT    NOT NULL UNIQUE,
  proveedor_id  INTEGER NOT NULL REFERENCES proveedores(id),
  fecha         TEXT    NOT NULL,
  estado        TEXT    NOT NULL CHECK (estado IN ('Pendiente','Recibida','Anulada')),
  total         REAL    NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS detalle_compra (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  compra_id       INTEGER NOT NULL REFERENCES compras(id) ON DELETE CASCADE,
  producto_id     INTEGER NOT NULL REFERENCES productos(id),
  cantidad        INTEGER NOT NULL CHECK (cantidad > 0),
  costo_unitario  REAL    NOT NULL CHECK (costo_unitario >= 0),
  subtotal        REAL    NOT NULL
);

CREATE TABLE IF NOT EXISTS ventas (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  numero           TEXT    NOT NULL UNIQUE,
  cliente_id       INTEGER NOT NULL REFERENCES clientes(id),
  fecha            TEXT    NOT NULL,
  subtotal         REAL    NOT NULL,
  iva              REAL    NOT NULL,
  envio            REAL    NOT NULL,
  total            REAL    NOT NULL,
  metodo_entrega   TEXT    NOT NULL,
  direccion_entrega TEXT,
  metodo_pago      TEXT    NOT NULL,
  referencia_pago  TEXT    NOT NULL,
  estado           TEXT    NOT NULL CHECK (estado IN ('Pagada','Anulada'))
);

CREATE TABLE IF NOT EXISTS detalle_venta (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id         INTEGER NOT NULL REFERENCES ventas(id) ON DELETE CASCADE,
  producto_id      INTEGER NOT NULL REFERENCES productos(id),
  cantidad         INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario  REAL    NOT NULL,
  subtotal         REAL    NOT NULL,
  iva              REAL    NOT NULL
);

CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id  INTEGER NOT NULL REFERENCES productos(id),
  fecha        TEXT    NOT NULL,
  tipo         TEXT    NOT NULL CHECK (tipo IN ('Entrada','Salida')),
  motivo       TEXT    NOT NULL,
  cantidad     INTEGER NOT NULL CHECK (cantidad > 0),
  referencia   TEXT,
  saldo        INTEGER NOT NULL
);
`;

/* ---------- utilidades ---------- */
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const nowISO = () => new Date().toISOString();
function daysAgoISO(d, h = 11) { const t = new Date(); t.setDate(t.getDate() - d); t.setHours(h, 15, 0, 0); return t.toISOString(); }

function q(sql, params = []) {          // SELECT -> array de objetos
  const st = db.prepare(sql); st.bind(params);
  const rows = []; while (st.step()) rows.push(st.getAsObject());
  st.free(); return rows;
}
const q1 = (sql, p = []) => q(sql, p)[0] || null;
function run(sql, params = []) { db.run(sql, params); return q1('SELECT last_insert_rowid() AS id').id; }

function persist() {
  const data = db.export();
  let bin = ''; const CH = 0x8000;
  for (let i = 0; i < data.length; i += CH) bin += String.fromCharCode.apply(null, data.subarray(i, i + CH));
  try { localStorage.setItem(DB_KEY, btoa(bin)); }
  catch (e) { throw new Error('No hay espacio para guardar los datos (use imágenes más pequeñas).'); }
}
function tx(fn) {                       // transacción: todo o nada
  db.run('BEGIN');
  try { const r = fn(); db.run('COMMIT'); persist(); return r; }
  catch (e) { db.run('ROLLBACK'); throw e; }
}

/* ---------- contraseñas (hash SHA-256 con sal) ---------- */
async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const newSalt = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

/* ---------- validaciones ---------- */
function cedulaValida(c) {               // cédula ecuatoriana (módulo 10)
  if (!/^\d{10}$/.test(c)) return false;
  const prov = +c.slice(0, 2); if (prov < 1 || (prov > 24 && prov !== 30)) return false;
  if (+c[2] >= 6) return false;
  let s = 0;
  for (let i = 0; i < 9; i++) { let v = +c[i] * (i % 2 === 0 ? 2 : 1); if (v > 9) v -= 9; s += v; }
  return ((10 - (s % 10)) % 10) === +c[9];
}
function identificacionValida(id) {     // cédula (10) o RUC persona natural (13, termina en 001)
  if (/^\d{13}$/.test(id)) return id.endsWith('001') && cedulaValida(id.slice(0, 10));
  return cedulaValida(id);
}
const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

/* ---------- inicialización ---------- */
async function initDB() {
  SQL = await initSqlJs({ locateFile: (f) => 'vendor/' + f });
  const saved = localStorage.getItem(DB_KEY);
  if (saved) {
    const bin = atob(saved); const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    db = new SQL.Database(u8);
    db.run('PRAGMA foreign_keys = ON;');
  } else {
    db = new SQL.Database();
    db.run(SCHEMA);
    await seed();
    persist();
  }
}
async function resetDB() { localStorage.removeItem(DB_KEY); await initDB(); }

async function seed() {
  const cats = [
    ['Cervezas artesanales', 'Botellas individuales de 330 ml'],
    ['Packs y cajas', 'Combos y cajas para compartir'],
    ['Accesorios', 'Vasos y artículos para cerveceros'],
  ];
  cats.forEach(([n, d]) => run('INSERT INTO categorias (nombre, descripcion) VALUES (?,?)', [n, d]));
  // código, nombre, categoría, precio, costo, stock inicial, mínimo, imagen, descripción
  const prods = [
    ['CNV-001', 'Rubia del Guayas Lager 330 ml', 1, 1.75, 0.70, 120, 20, 'img/lager.png', 'Lager dorada y ligera, 4,5 % alc.'],
    ['CNV-002', 'Montañita IPA 330 ml', 1, 2.50, 1.05, 80, 15, 'img/ipa.png', 'India Pale Ale con lúpulo cítrico, 6,2 % alc.'],
    ['CNV-003', 'Chimborazo Stout 330 ml', 1, 2.75, 1.15, 5, 10, 'img/stout.png', 'Stout con notas de café y cacao ecuatoriano, 5,8 % alc.'],
    ['CNV-004', 'Galápagos Wheat 330 ml', 1, 2.25, 0.95, 60, 10, 'img/wheat.png', 'Cerveza de trigo turbia y refrescante, 5 % alc.'],
    ['CNV-005', 'Cotopaxi Amber Ale 330 ml', 1, 2.40, 1.00, 40, 10, 'img/amber.png', 'Ale ámbar maltosa con final a caramelo, 5,5 % alc.'],
    ['CNV-006', 'Malecón Pilsner 330 ml', 1, 1.90, 0.75, 0, 10, 'img/pilsner.png', 'Pilsner de temporada.'],
    ['CNV-101', 'Six-pack Rubia del Guayas', 2, 9.50, 4.00, 30, 5, 'img/sixpack.png', '6 botellas Lager de 330 ml.'],
    ['CNV-102', 'Pack degustación 4 estilos', 2, 9.90, 4.30, 15, 5, 'img/degustacion.png', 'Lager, IPA, Stout y Wheat: una de cada una.'],
    ['CNV-103', 'Caja 12 Montañita IPA', 2, 27.00, 12.00, 10, 3, 'img/caja.png', '12 botellas IPA de 330 ml.'],
    ['CNV-201', 'Vaso cervecero 400 ml', 3, 4.50, 1.80, 50, 10, 'img/vaso.png', 'Vaso de vidrio con el logo de la cervecería.'],
    ['CNV-202', 'Destapador metálico', 3, 3.00, 0.90, 100, 10, 'img/destapador.png', 'Destapador de acero con imán.'],
  ];
  const fIni = daysAgoISO(10, 8);
  prods.forEach(([c, n, cat, p, co, st, mi, img, d]) => {
    const id = run('INSERT INTO productos (codigo,nombre,descripcion,categoria_id,precio,costo,stock,stock_minimo,imagen) VALUES (?,?,?,?,?,?,0,?,?)', [c, n, d, cat, p, co, mi, img]);
    if (st > 0) {
      db.run('UPDATE productos SET stock = ? WHERE id = ?', [st, id]);
      db.run('INSERT INTO movimientos_inventario (producto_id,fecha,tipo,motivo,cantidad,referencia,saldo) VALUES (?,?,?,?,?,?,?)', [id, fIni, 'Entrada', 'Inventario inicial', st, 'INV-INICIAL', st]);
    }
  });
  run('INSERT INTO proveedores (ruc,nombre,telefono,email) VALUES (?,?,?,?)', ['0990000001001', 'Maltería del Litoral S.A. (ficticio)', '042000001', 'ventas@malteria.example.com']);
  run('INSERT INTO proveedores (ruc,nombre,telefono,email) VALUES (?,?,?,?)', ['1790000002001', 'Envases Andinos Cía. Ltda. (ficticio)', '022000002', 'pedidos@envases.example.com']);

  // usuario administrador
  const salt = newSalt();
  run('INSERT INTO usuarios (email,password_hash,salt,rol) VALUES (?,?,?,?)', ['admin@cerveceria.test', await sha256(salt + 'admin123'), salt, 'admin']);

  // clientes de ejemplo (ficticios) con usuario
  const demo = [
    ['0926687856', 'María', 'Torres Vera', 'maria.torres@example.com', '0991112233', 'Av. 9 de Octubre 100', 'Guayaquil'],
    ['1710034065', 'Carlos', 'Andrade León', 'carlos.andrade@example.com', '0982223344', 'Calle Bolívar 45', 'Quito'],
  ];
  for (const [ced, n, a, e, t, d, c] of demo) {
    const cid = run('INSERT INTO clientes (identificacion,nombres,apellidos,email,telefono,direccion,ciudad,fecha_registro) VALUES (?,?,?,?,?,?,?,?)', [ced, n, a, e, t, d, c, daysAgoISO(9)]);
    const s = newSalt();
    run('INSERT INTO usuarios (email,password_hash,salt,rol,cliente_id) VALUES (?,?,?,?,?)', [e, await sha256(s + 'cliente123'), s, 'cliente', cid]);
  }
  // compra a proveedor ya recibida (entrada de inventario)
  const cid = crearCompra(1, [{ producto_id: 2, cantidad: 24, costo_unitario: 1.05 }], daysAgoISO(5, 9), true);
  recibirCompra(cid, daysAgoISO(4, 10), true);
  // ventas de ejemplo
  registrarVenta(1, [{ producto_id: 1, cantidad: 6 }, { producto_id: 10, cantidad: 2 }], { metodo_entrega: 'Retiro en planta', direccion: '', referencia: 'SIM-DEMO01' }, daysAgoISO(2, 16), true);
  registrarVenta(2, [{ producto_id: 7, cantidad: 2 }, { producto_id: 2, cantidad: 4 }], { metodo_entrega: 'Envío a domicilio', direccion: 'Calle Bolívar 45, Quito', referencia: 'SIM-DEMO02' }, daysAgoISO(1, 19), true);
  registrarVenta(1, [{ producto_id: 8, cantidad: 1 }], { metodo_entrega: 'Retiro en planta', direccion: '', referencia: 'SIM-DEMO03' }, daysAgoISO(0, 10), true);
}

/* ---------- usuarios y clientes ---------- */
async function registrarCliente(d) {
  const req = ['identificacion', 'nombres', 'apellidos', 'email', 'telefono', 'direccion', 'ciudad', 'password'];
  for (const k of req) if (!String(d[k] || '').trim()) throw new Error('Complete todos los campos obligatorios.');
  d.email = d.email.trim().toLowerCase();
  if (!identificacionValida(d.identificacion.trim())) throw new Error('La cédula o RUC no es válida.');
  if (!emailValido(d.email)) throw new Error('El correo electrónico no es válido.');
  if (!/^0\d{8,9}$/.test(d.telefono.trim())) throw new Error('El teléfono debe tener 9 o 10 dígitos y empezar con 0.');
  if (d.password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');
  if (d.password !== d.password2) throw new Error('Las contraseñas no coinciden.');
  if (q1('SELECT 1 FROM clientes WHERE identificacion = ?', [d.identificacion.trim()])) throw new Error('Ya existe un cliente con esa identificación.');
  if (q1('SELECT 1 FROM usuarios WHERE email = ?', [d.email])) throw new Error('Ya existe una cuenta con ese correo.');
  const salt = newSalt(); const hash = await sha256(salt + d.password);
  return tx(() => {
    const cid = run('INSERT INTO clientes (identificacion,nombres,apellidos,email,telefono,direccion,ciudad,fecha_registro) VALUES (?,?,?,?,?,?,?,?)',
      [d.identificacion.trim(), d.nombres.trim(), d.apellidos.trim(), d.email, d.telefono.trim(), d.direccion.trim(), d.ciudad.trim(), nowISO()]);
    run('INSERT INTO usuarios (email,password_hash,salt,rol,cliente_id) VALUES (?,?,?,?,?)', [d.email, hash, salt, 'cliente', cid]);
    return cid;
  });
}
async function login(email, password) {
  const u = q1('SELECT u.*, c.activo AS cliente_activo FROM usuarios u LEFT JOIN clientes c ON c.id = u.cliente_id WHERE u.email = ?', [String(email).trim().toLowerCase()]);
  if (!u || (await sha256(u.salt + password)) !== u.password_hash) throw new Error('Correo o contraseña incorrectos.');
  if (u.rol === 'cliente' && !u.cliente_activo) throw new Error('La cuenta está desactivada. Contacte a la tienda.');
  return { id: u.id, email: u.email, rol: u.rol, cliente_id: u.cliente_id };
}
function guardarCliente(d, id) {
  for (const k of ['identificacion', 'nombres', 'apellidos', 'email']) if (!String(d[k] || '').trim()) throw new Error('Identificación, nombres, apellidos y correo son obligatorios.');
  if (!identificacionValida(d.identificacion.trim())) throw new Error('La cédula o RUC no es válida.');
  const email = d.email.trim().toLowerCase();
  if (!emailValido(email)) throw new Error('El correo electrónico no es válido.');
  if (q1('SELECT 1 FROM clientes WHERE identificacion = ? AND id <> ?', [d.identificacion.trim(), id || 0])) throw new Error('Ya existe un cliente con esa identificación.');
  if (q1('SELECT 1 FROM clientes WHERE email = ? AND id <> ?', [email, id || 0])) throw new Error('Ya existe un cliente con ese correo.');
  const v = [d.identificacion.trim(), d.nombres.trim(), d.apellidos.trim(), email, (d.telefono || '').trim(), (d.direccion || '').trim(), (d.ciudad || '').trim(), d.activo ? 1 : 0];
  return tx(() => {
    if (id) {
      db.run('UPDATE clientes SET identificacion=?,nombres=?,apellidos=?,email=?,telefono=?,direccion=?,ciudad=?,activo=? WHERE id=?', [...v, id]);
      db.run('UPDATE usuarios SET email=? WHERE cliente_id=?', [email, id]);
      return id;
    }
    return run('INSERT INTO clientes (identificacion,nombres,apellidos,email,telefono,direccion,ciudad,activo,fecha_registro) VALUES (?,?,?,?,?,?,?,?,?)', [...v, nowISO()]);
  });
}
function eliminarCliente(id) {
  const n = q1('SELECT COUNT(*) AS n FROM ventas WHERE cliente_id = ?', [id]).n;
  if (n > 0) throw new Error(`No se puede eliminar: el cliente tiene ${n} venta(s) registrada(s). Puede desactivarlo.`);
  tx(() => db.run('DELETE FROM clientes WHERE id = ?', [id]));
}

/* ---------- categorías y productos ---------- */
function guardarCategoria(d, id) {
  const nombre = String(d.nombre || '').trim();
  if (!nombre) throw new Error('El nombre de la categoría es obligatorio.');
  if (q1('SELECT 1 FROM categorias WHERE lower(nombre) = lower(?) AND id <> ?', [nombre, id || 0])) throw new Error('Ya existe una categoría con ese nombre.');
  return tx(() => id
    ? (db.run('UPDATE categorias SET nombre=?, descripcion=?, activo=? WHERE id=?', [nombre, d.descripcion || '', d.activo ? 1 : 0, id]), id)
    : run('INSERT INTO categorias (nombre, descripcion, activo) VALUES (?,?,?)', [nombre, d.descripcion || '', d.activo ? 1 : 0]));
}
function eliminarCategoria(id) {
  const n = q1('SELECT COUNT(*) AS n FROM productos WHERE categoria_id = ?', [id]).n;
  if (n > 0) throw new Error(`No se puede eliminar: la categoría tiene ${n} producto(s). Muévalos o desactive la categoría.`);
  tx(() => db.run('DELETE FROM categorias WHERE id = ?', [id]));
}
function guardarProducto(d, id) {
  const codigo = String(d.codigo || '').trim().toUpperCase(); const nombre = String(d.nombre || '').trim();
  if (!codigo || !nombre) throw new Error('Código y nombre son obligatorios.');
  const precio = +d.precio, costo = +(d.costo || 0), minimo = parseInt(d.stock_minimo || 0, 10), inicial = parseInt(d.stock_inicial || 0, 10);
  if (!(precio > 0)) throw new Error('El precio debe ser mayor que 0.');
  if (costo < 0 || minimo < 0 || inicial < 0 || Number.isNaN(inicial)) throw new Error('Costo, stock mínimo y stock inicial no pueden ser negativos.');
  if (!q1('SELECT 1 FROM categorias WHERE id = ?', [d.categoria_id])) throw new Error('Seleccione una categoría.');
  if (q1('SELECT 1 FROM productos WHERE codigo = ? AND id <> ?', [codigo, id || 0])) throw new Error('Ya existe un producto con ese código.');
  return tx(() => {
    if (id) {
      const img = d.imagen ? ', imagen=?' : '';
      db.run(`UPDATE productos SET codigo=?, nombre=?, descripcion=?, categoria_id=?, precio=?, costo=?, stock_minimo=?, activo=?${img} WHERE id=?`,
        [codigo, nombre, d.descripcion || '', d.categoria_id, r2(precio), r2(costo), minimo, d.activo ? 1 : 0, ...(d.imagen ? [d.imagen] : []), id]);
      return id;
    }
    const pid = run('INSERT INTO productos (codigo,nombre,descripcion,categoria_id,precio,costo,stock,stock_minimo,imagen,activo) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [codigo, nombre, d.descripcion || '', d.categoria_id, r2(precio), r2(costo), inicial, minimo, d.imagen || 'img/destapador.png', d.activo ? 1 : 0]);
    if (inicial > 0) db.run('INSERT INTO movimientos_inventario (producto_id,fecha,tipo,motivo,cantidad,referencia,saldo) VALUES (?,?,?,?,?,?,?)', [pid, nowISO(), 'Entrada', 'Inventario inicial', inicial, 'INV-INICIAL', inicial]);
    return pid;
  });
}
function eliminarProducto(id) {
  const v = q1('SELECT COUNT(*) AS n FROM detalle_venta WHERE producto_id = ?', [id]).n;
  const c = q1('SELECT COUNT(*) AS n FROM detalle_compra WHERE producto_id = ?', [id]).n;
  if (v + c > 0) throw new Error('No se puede eliminar: el producto tiene ventas o compras registradas. Puede desactivarlo para ocultarlo del catálogo.');
  tx(() => { db.run('DELETE FROM movimientos_inventario WHERE producto_id = ?', [id]); db.run('DELETE FROM productos WHERE id = ?', [id]); });
}

/* ---------- proveedores ---------- */
function guardarProveedor(d, id) {
  const ruc = String(d.ruc || '').trim(); const nombre = String(d.nombre || '').trim();
  if (!/^\d{13}$/.test(ruc)) throw new Error('El RUC debe tener 13 dígitos.');
  if (!nombre) throw new Error('El nombre del proveedor es obligatorio.');
  if (q1('SELECT 1 FROM proveedores WHERE ruc = ? AND id <> ?', [ruc, id || 0])) throw new Error('Ya existe un proveedor con ese RUC.');
  return tx(() => id
    ? (db.run('UPDATE proveedores SET ruc=?, nombre=?, telefono=?, email=? WHERE id=?', [ruc, nombre, d.telefono || '', d.email || '', id]), id)
    : run('INSERT INTO proveedores (ruc,nombre,telefono,email) VALUES (?,?,?,?)', [ruc, nombre, d.telefono || '', d.email || '']));
}
function eliminarProveedor(id) {
  if (q1('SELECT 1 FROM compras WHERE proveedor_id = ?', [id])) throw new Error('No se puede eliminar: el proveedor tiene órdenes de compra.');
  tx(() => db.run('DELETE FROM proveedores WHERE id = ?', [id]));
}

/* ---------- compras (entradas de inventario) ---------- */
function siguienteNumero(tabla, prefijo) {
  const n = q1(`SELECT COUNT(*) AS n FROM ${tabla}`).n + 1;
  return prefijo + String(n).padStart(6, '0');
}
function crearCompra(proveedor_id, items, fecha, sinTx) {
  if (!q1('SELECT 1 FROM proveedores WHERE id = ?', [proveedor_id])) throw new Error('Seleccione un proveedor.');
  items = items.filter((i) => i.producto_id && i.cantidad);
  if (!items.length) throw new Error('Agregue al menos un producto a la orden de compra.');
  for (const i of items) if (!(parseInt(i.cantidad, 10) > 0) || !(+i.costo_unitario >= 0)) throw new Error('Cantidades y costos deben ser positivos.');
  const fn = () => {
    const total = r2(items.reduce((s, i) => s + i.cantidad * i.costo_unitario, 0));
    const id = run('INSERT INTO compras (numero,proveedor_id,fecha,estado,total) VALUES (?,?,?,?,?)', [siguienteNumero('compras', 'OC-'), proveedor_id, fecha || nowISO(), 'Pendiente', total]);
    items.forEach((i) => db.run('INSERT INTO detalle_compra (compra_id,producto_id,cantidad,costo_unitario,subtotal) VALUES (?,?,?,?,?)', [id, i.producto_id, parseInt(i.cantidad, 10), r2(+i.costo_unitario), r2(i.cantidad * i.costo_unitario)]));
    return id;
  };
  return sinTx ? fn() : tx(fn);
}
function recibirCompra(id, fecha, sinTx) {
  const c = q1('SELECT * FROM compras WHERE id = ?', [id]);
  if (!c || c.estado !== 'Pendiente') throw new Error('Solo se pueden recibir órdenes pendientes.');
  const fn = () => {
    q('SELECT * FROM detalle_compra WHERE compra_id = ?', [id]).forEach((d) => {
      db.run('UPDATE productos SET stock = stock + ?, costo = ? WHERE id = ?', [d.cantidad, d.costo_unitario, d.producto_id]);
      const saldo = q1('SELECT stock FROM productos WHERE id = ?', [d.producto_id]).stock;
      db.run('INSERT INTO movimientos_inventario (producto_id,fecha,tipo,motivo,cantidad,referencia,saldo) VALUES (?,?,?,?,?,?,?)', [d.producto_id, fecha || nowISO(), 'Entrada', 'Compra a proveedor', d.cantidad, c.numero, saldo]);
    });
    db.run("UPDATE compras SET estado = 'Recibida' WHERE id = ?", [id]);
  };
  return sinTx ? fn() : tx(fn);
}
function anularCompra(id) {
  const c = q1('SELECT * FROM compras WHERE id = ?', [id]);
  if (!c || c.estado !== 'Pendiente') throw new Error('Solo se pueden anular órdenes pendientes (las recibidas ya ingresaron al inventario).');
  tx(() => db.run("UPDATE compras SET estado = 'Anulada' WHERE id = ?", [id]));
}

/* ---------- carrito y ventas ---------- */
function calcularTotales(items, metodo_entrega) {
  let subtotal = 0, iva = 0;
  const lineas = items.map((i) => {
    const p = q1('SELECT * FROM productos WHERE id = ?', [i.producto_id]);
    const sub = r2(p.precio * i.cantidad); const iv = r2(sub * IVA);
    subtotal += sub; iva += iv;
    return { ...i, producto: p, precio_unitario: p.precio, subtotal: sub, iva: iv };
  });
  subtotal = r2(subtotal); iva = r2(iva);
  const envio = metodo_entrega === 'Envío a domicilio' ? (subtotal >= ENVIO_GRATIS_DESDE ? 0 : ENVIO_DOMICILIO) : 0;
  return { lineas, subtotal, iva, envio: r2(envio), total: r2(subtotal + iva + envio) };
}
function validarCantidad(producto_id, cantidad) {   // regla de stock y de máximo
  const p = q1('SELECT * FROM productos WHERE id = ?', [producto_id]);
  if (!p || !p.activo) throw new Error('El producto no está disponible.');
  cantidad = parseInt(cantidad, 10);
  if (!(cantidad > 0)) throw new Error('La cantidad debe ser mayor que cero.');
  if (p.stock <= 0) throw new Error(`«${p.nombre}» está agotado.`);
  if (cantidad > p.stock) throw new Error(`Stock insuficiente: pidió ${cantidad} unidades de «${p.nombre}», pero solo hay ${p.stock} disponibles.`);
  if (cantidad > MAX_UNIDADES) throw new Error(`Máximo ${MAX_UNIDADES} unidades por producto en cada pedido.`);
  return p;
}
function registrarVenta(cliente_id, items, datos, fecha, sinTx) {
  const cli = q1('SELECT * FROM clientes WHERE id = ? AND activo = 1', [cliente_id]);
  if (!cli) throw new Error('Debe iniciar sesión con una cuenta de cliente activa.');
  if (!items.length) throw new Error('El carrito está vacío.');
  if (datos.metodo_entrega === 'Envío a domicilio' && !String(datos.direccion || '').trim()) throw new Error('Ingrese la dirección de entrega.');
  const fn = () => {
    items.forEach((i) => validarCantidad(i.producto_id, i.cantidad));          // se revalida el stock al confirmar
    const t = calcularTotales(items, datos.metodo_entrega);
    const numero = siguienteNumero('ventas', 'V-');
    const f = fecha || nowISO();
    const vid = run('INSERT INTO ventas (numero,cliente_id,fecha,subtotal,iva,envio,total,metodo_entrega,direccion_entrega,metodo_pago,referencia_pago,estado) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [numero, cliente_id, f, t.subtotal, t.iva, t.envio, t.total, datos.metodo_entrega, datos.direccion || '', 'Tarjeta (SIMULADO)', datos.referencia, 'Pagada']);
    t.lineas.forEach((l) => {
      db.run('INSERT INTO detalle_venta (venta_id,producto_id,cantidad,precio_unitario,subtotal,iva) VALUES (?,?,?,?,?,?)', [vid, l.producto_id, l.cantidad, l.precio_unitario, l.subtotal, l.iva]);
      db.run('UPDATE productos SET stock = stock - ? WHERE id = ?', [l.cantidad, l.producto_id]);   // CHECK (stock >= 0) impide negativos
      const saldo = q1('SELECT stock FROM productos WHERE id = ?', [l.producto_id]).stock;
      db.run('INSERT INTO movimientos_inventario (producto_id,fecha,tipo,motivo,cantidad,referencia,saldo) VALUES (?,?,?,?,?,?,?)', [l.producto_id, f, 'Salida', 'Venta en línea', l.cantidad, numero, saldo]);
    });
    return vid;
  };
  return sinTx ? fn() : tx(fn);
}
function anularVenta(id) {
  const v = q1('SELECT * FROM ventas WHERE id = ?', [id]);
  if (!v || v.estado !== 'Pagada') throw new Error('La venta ya está anulada.');
  tx(() => {
    q('SELECT * FROM detalle_venta WHERE venta_id = ?', [id]).forEach((d) => {
      db.run('UPDATE productos SET stock = stock + ? WHERE id = ?', [d.cantidad, d.producto_id]);
      const saldo = q1('SELECT stock FROM productos WHERE id = ?', [d.producto_id]).stock;
      db.run('INSERT INTO movimientos_inventario (producto_id,fecha,tipo,motivo,cantidad,referencia,saldo) VALUES (?,?,?,?,?,?,?)', [d.producto_id, nowISO(), 'Entrada', 'Anulación de venta', d.cantidad, v.numero, saldo]);
    });
    db.run("UPDATE ventas SET estado = 'Anulada' WHERE id = ?", [id]);
  });
}
