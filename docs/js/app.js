/* =====================================================================
   Interfaz — Mi Cervecería Nacional (tienda en línea + administración)
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toFixed(2);
const fFecha = (iso) => new Date(iso).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' });
const fDia = (iso) => new Date(iso).toLocaleDateString('es-EC');
const imgSrc = (p) => esc(p.imagen || 'img/destapador.png');

/* ---------- sesión y carrito ---------- */
const S = {
  get user() { try { return JSON.parse(localStorage.getItem('mcn_session')); } catch { return null; } },
  set user(u) { u ? localStorage.setItem('mcn_session', JSON.stringify(u)) : localStorage.removeItem('mcn_session'); },
  get cart() { try { return JSON.parse(localStorage.getItem('mcn_cart')) || []; } catch { return []; } },
  set cart(c) { localStorage.setItem('mcn_cart', JSON.stringify(c)); updateCartBadge(); },
};
function updateCartBadge() { const b = $('#cart-count'); if (b) { const n = S.cart.reduce((s, i) => s + i.cantidad, 0); b.textContent = n; b.hidden = !n; } }

/* ---------- notificaciones y modal ---------- */
function toast(msg, type = 'ok') {
  const t = document.createElement('div'); t.className = `toast ${type}`; t.setAttribute('role', 'status'); t.textContent = msg;
  const box = $('#toasts'); box.appendChild(t); while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), type === 'error' ? 6000 : 3500);
}
function modal(title, bodyHTML, onSubmit, submitText = 'Guardar') {
  const m = $('#modal');
  m.innerHTML = `<div class="modal-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Cerrar">✕</button></div>
    <form class="modal-body" novalidate>${bodyHTML}
      <div class="form-error" hidden></div>
      <div class="modal-actions"><button type="button" class="btn ghost" data-close>Cancelar</button>${onSubmit ? `<button class="btn primary" type="submit">${esc(submitText)}</button>` : ''}</div>
    </form></div>`;
  m.hidden = false;
  const close = () => { m.hidden = true; m.innerHTML = ''; };
  $$('[data-close]', m).forEach((b) => b.onclick = close);
  m.onclick = (e) => { if (e.target === m) close(); };
  const form = $('form', m);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = $('.form-error', m); err.hidden = true;
    try { await onSubmit(formData(form), form); close(); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
  const first = $('input,select,textarea', form); if (first) first.focus();
  return form;
}
function formData(form) {
  const o = {}; new FormData(form).forEach((v, k) => { o[k] = v; });
  $$('input[type=checkbox]', form).forEach((c) => { o[c.name] = c.checked; });
  return o;
}
function confirmar(msg, fn) {
  modal('Confirmar', `<p>${esc(msg)}</p>`, () => fn(), 'Sí, continuar');
}
async function imageToDataURL(file, max = 420) {
  if (!file || !file.size) return '';
  if (!file.type.startsWith('image/')) throw new Error('El archivo debe ser una imagen.');
  const url = URL.createObjectURL(file);
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', 0.82);
}

/* ---------- router ---------- */
const routes = {};
const route = (path, fn) => { routes[path] = fn; };
function go(hash) { location.hash = hash; }
async function render() {
  const path = location.hash.replace(/^#/, '').split('?')[0];
  const segs = path.split('/').filter(Boolean);
  let key, rest;
  if (segs[0] === 'admin') { key = segs[1] ? '/admin/' + segs[1] : '/admin'; rest = segs.slice(2); }
  else { key = '/' + (segs[0] || ''); rest = segs.slice(1); }
  const fn = routes[key] || routes['/'];
  renderHeader();
  const main = $('#main');
  try { main.innerHTML = ''; await fn(main, ...rest); }
  catch (e) { main.innerHTML = `<div class="card"><h2>Ocurrió un error</h2><p>${esc(e.message)}</p></div>`; console.error(e); }
  window.scrollTo(0, 0);
  $('#main').focus({ preventScroll: true });
}
window.addEventListener('hashchange', render);

function renderHeader() {
  const u = S.user; const h = location.hash || '#/';
  const isAdminView = h.startsWith('#/admin');
  const link = (href, text, extra = '') => `<a href="${href}" class="${h === href || (href !== '#/' && h.startsWith(href) && href.length > 2) ? 'active' : ''}" ${extra}>${text}</a>`;
  $('#nav').innerHTML = isAdminView && u?.rol === 'admin'
    ? `${link('#/admin', 'Panel')}${link('#/admin/ventas', 'Ventas')}${link('#/admin/clientes', 'Clientes')}${link('#/admin/productos', 'Productos')}${link('#/admin/categorias', 'Categorías')}${link('#/admin/compras', 'Compras')}${link('#/admin/inventario', 'Inventario')}${link('#/admin/proveedores', 'Proveedores')}${link('#/admin/bd', 'Base de datos')}
       <span class="sep"></span><a href="#/">Ver tienda</a><button class="btn small ghost" id="logout">Salir</button>`
    : `${link('#/', 'Inicio')}${link('#/catalogo', 'Catálogo')}
       <a href="#/carrito" class="cart-link ${h === '#/carrito' ? 'active' : ''}">Carrito <span id="cart-count" class="badge" hidden>0</span></a>
       <span class="sep"></span>
       ${u ? `${u.rol === 'admin' ? link('#/admin', 'Administración') : link('#/mis-compras', 'Mis compras')}<span class="user-chip" title="${esc(u.email)}">${esc(u.email.split('@')[0])}</span><button class="btn small ghost" id="logout">Salir</button>`
           : `${link('#/login', 'Ingresar')}<a href="#/registro" class="btn small primary">Crear cuenta</a>`}`;
  const lo = $('#logout'); if (lo) lo.onclick = () => { S.user = null; toast('Sesión cerrada.'); go('#/'); };
  updateCartBadge();
}
function requireAdmin(main) {
  if (S.user?.rol !== 'admin') {
    main.innerHTML = `<div class="card narrow"><h2>Acceso restringido</h2><p>Esta sección es solo para el administrador de la tienda.</p><a class="btn primary" href="#/login?next=admin">Ingresar como administrador</a></div>`;
    return false;
  }
  return true;
}

/* =====================================================================
   PARTE DEL CLIENTE
   ===================================================================== */
function productCard(p) {
  const stockTxt = p.stock <= 0 ? '<span class="stock out">Agotado</span>'
    : p.stock <= p.stock_minimo ? `<span class="stock low">¡Últimas ${p.stock} unidades!</span>` : `<span class="stock ok">Disponible: ${p.stock}</span>`;
  return `<article class="product" data-id="${p.id}">
    <img src="${imgSrc(p)}" alt="${esc(p.nombre)}" loading="lazy">
    <div class="product-body">
      <span class="cat">${esc(p.categoria)}</span>
      <h3>${esc(p.nombre)}</h3>
      <p class="desc">${esc(p.descripcion)}</p>
      <div class="price-row"><strong class="price">${money(p.precio)}</strong><small>+ IVA</small></div>
      ${stockTxt}
      <div class="add-row">
        <label class="sr-only" for="qty-${p.id}">Cantidad</label>
        <input type="number" id="qty-${p.id}" class="qty" min="1" value="1" ${p.stock <= 0 ? 'disabled' : ''}>
        <button class="btn primary add" ${p.stock <= 0 ? 'disabled' : ''}>Agregar</button>
      </div>
    </div></article>`;
}
function bindAddButtons(root) {
  $$('.product', root).forEach((card) => {
    const b = $('.add', card); if (!b) return;
    b.onclick = () => {
      const id = +card.dataset.id; const qty = parseInt($('.qty', card).value, 10);
      const cart = S.cart; const line = cart.find((i) => i.producto_id === id);
      const nueva = (line ? line.cantidad : 0) + qty;
      try {
        validarCantidad(id, nueva);
        if (line) line.cantidad = nueva; else cart.push({ producto_id: id, cantidad: qty });
        S.cart = cart; toast(`Agregado al carrito (${nueva} en total).`);
      } catch (e) { toast(e.message, 'error'); }
    };
  });
}
const productosActivos = (where = '', p = []) => q(`SELECT p.*, c.nombre AS categoria FROM productos p JOIN categorias c ON c.id = p.categoria_id WHERE p.activo = 1 AND c.activo = 1 ${where} ORDER BY c.id, p.nombre`, p);

route('/', (main) => {
  const dest = productosActivos('AND p.stock > 0').slice(0, 4);
  main.innerHTML = `
  <section class="hero">
    <div><p class="eyebrow">Cerveza artesanal ecuatoriana</p>
      <h1>Del tanque de la cervecería a tu mesa</h1>
      <p class="lead">Compra en línea nuestras cervezas, packs y accesorios. Regístrate, arma tu carrito y recibe tu comprobante al instante.</p>
      <div class="hero-actions"><a href="#/catalogo" class="btn primary big">Ver catálogo</a>${S.user ? '' : '<a href="#/registro" class="btn ghost big">Crear cuenta</a>'}</div>
    </div>
    <img src="img/hero.png" onerror="this.onerror=null;this.src='img/sixpack.png'" alt="" class="hero-img">
  </section>
  <section><h2>Cómo comprar</h2>
    <ol class="steps">
      <li><b>1. Regístrate</b><span>Crea tu cuenta con tu cédula, datos y contraseña.</span></li>
      <li><b>2. Elige</b><span>Revisa el catálogo y la disponibilidad de cada producto.</span></li>
      <li><b>3. Carrito</b><span>Ajusta cantidades; el sistema valida el stock.</span></li>
      <li><b>4. Paga</b><span>Confirma la entrega y realiza el pago <em>simulado</em>.</span></li>
      <li><b>5. Comprobante</b><span>Recibe tu número de venta y consúltalo cuando quieras.</span></li>
    </ol></section>
  <section><div class="section-head"><h2>Destacados</h2><a href="#/catalogo">Ver todo →</a></div>
    <div class="grid">${dest.map(productCard).join('')}</div></section>`;
  bindAddButtons(main);
});

route('/catalogo', (main) => {
  const cats = q('SELECT * FROM categorias WHERE activo = 1 ORDER BY id');
  main.innerHTML = `<div class="section-head"><h1>Catálogo</h1>
    <input type="search" id="buscar" placeholder="Buscar producto…" aria-label="Buscar producto"></div>
    <div class="chips" role="group" aria-label="Categorías"><button class="chip active" data-cat="">Todas</button>${cats.map((c) => `<button class="chip" data-cat="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>
    <div class="grid" id="grid"></div>`;
  let cat = '', txt = '';
  const draw = () => {
    const where = []; const p = [];
    if (cat) { where.push('AND p.categoria_id = ?'); p.push(cat); }
    if (txt) { where.push('AND (p.nombre LIKE ? OR p.descripcion LIKE ?)'); p.push(`%${txt}%`, `%${txt}%`); }
    const list = productosActivos(where.join(' '), p);
    $('#grid').innerHTML = list.length ? list.map(productCard).join('') : '<p class="muted">No hay productos que coincidan.</p>';
    bindAddButtons($('#grid'));
  };
  $$('.chip', main).forEach((b) => b.onclick = () => { $$('.chip', main).forEach((x) => x.classList.remove('active')); b.classList.add('active'); cat = b.dataset.cat; draw(); });
  $('#buscar').oninput = (e) => { txt = e.target.value.trim(); draw(); };
  draw();
});

route('/carrito', (main) => {
  const cart = S.cart.filter((i) => q1('SELECT 1 FROM productos WHERE id = ?', [i.producto_id]));
  if (!cart.length) { main.innerHTML = `<div class="card narrow center"><h1>Tu carrito está vacío</h1><p>Agrega productos desde el catálogo.</p><a class="btn primary" href="#/catalogo">Ir al catálogo</a></div>`; return; }
  const t = calcularTotales(cart, 'Retiro en planta');
  main.innerHTML = `<h1>Carrito de compras</h1>
  <div class="two-col"><div class="card">
    <table class="table cart"><thead><tr><th>Producto</th><th>Precio</th><th>Cantidad</th><th>Subtotal</th><th></th></tr></thead><tbody>
    ${t.lineas.map((l) => `<tr data-id="${l.producto_id}">
      <td class="prod-cell"><img src="${imgSrc(l.producto)}" alt=""><div><b>${esc(l.producto.nombre)}</b><small>Disponible: ${l.producto.stock}</small></div></td>
      <td>${money(l.precio_unitario)}</td>
      <td><div class="stepper"><button class="icon-btn minus" aria-label="Restar">−</button><input type="number" class="qty" min="1" value="${l.cantidad}" aria-label="Cantidad"><button class="icon-btn plus" aria-label="Sumar">+</button></div></td>
      <td>${money(l.subtotal)}</td>
      <td><button class="link danger remove">Eliminar</button></td></tr>`).join('')}
    </tbody></table></div>
    <aside class="card summary"><h2>Resumen</h2>
      <dl><dt>Subtotal</dt><dd>${money(t.subtotal)}</dd><dt>IVA 15 %</dt><dd>${money(t.iva)}</dd><dt>Envío</dt><dd>Se elige al pagar</dd><dt class="total">Total</dt><dd class="total">${money(t.total)}</dd></dl>
      <a href="#/checkout" class="btn primary block">Continuar con la compra</a>
      <a href="#/catalogo" class="btn ghost block">Seguir comprando</a></aside></div>`;
  const setQty = (id, n) => {
    const c = S.cart; const line = c.find((i) => i.producto_id === id);
    try { validarCantidad(id, n); line.cantidad = parseInt(n, 10); S.cart = c; render(); }
    catch (e) { toast(e.message, 'error'); render(); }
  };
  $$('tr[data-id]', main).forEach((tr) => {
    const id = +tr.dataset.id; const inp = $('.qty', tr);
    $('.plus', tr).onclick = () => setQty(id, +inp.value + 1);
    $('.minus', tr).onclick = () => (+inp.value > 1 ? setQty(id, +inp.value - 1) : null);
    inp.onchange = () => setQty(id, inp.value);
    $('.remove', tr).onclick = () => { S.cart = S.cart.filter((i) => i.producto_id !== id); toast('Producto eliminado del carrito.'); render(); };
  });
});

route('/checkout', (main) => {
  const u = S.user; const cart = S.cart;
  if (!cart.length) return go('#/carrito');
  if (!u) { main.innerHTML = `<div class="card narrow center"><h1>Inicia sesión para comprar</h1><p>Necesitas una cuenta de cliente para confirmar tu pedido.</p><div class="row center"><a class="btn primary" href="#/login?next=checkout">Ingresar</a><a class="btn ghost" href="#/registro?next=checkout">Crear cuenta</a></div></div>`; return; }
  if (u.rol !== 'cliente') { main.innerHTML = `<div class="card narrow"><h1>Cuenta de administrador</h1><p>Para comprar, cierre sesión e ingrese con una cuenta de cliente.</p></div>`; return; }
  const c = q1('SELECT * FROM clientes WHERE id = ?', [u.cliente_id]);
  main.innerHTML = `<h1>Confirmar pedido</h1>
  <div class="notice warn"><b>PAGO SIMULADO.</b> Proyecto académico: no se realiza ningún cobro. Use datos de tarjeta ficticios (por ejemplo 4242 4242 4242 4242); nunca ingrese una tarjeta real.</div>
  <div class="two-col"><form class="card" id="pay" novalidate>
    <h2>1. Datos del cliente</h2>
    <p class="muted">${esc(c.nombres)} ${esc(c.apellidos)} · CI/RUC ${esc(c.identificacion)} · ${esc(c.email)} · ${esc(c.telefono)}</p>
    <h2>2. Entrega</h2>
    <label class="radio"><input type="radio" name="metodo_entrega" value="Retiro en planta" checked> Retiro en planta (gratis)</label>
    <label class="radio"><input type="radio" name="metodo_entrega" value="Envío a domicilio"> Envío a domicilio ($${ENVIO_DOMICILIO.toFixed(2)}; gratis desde $${ENVIO_GRATIS_DESDE})</label>
    <label>Dirección de entrega<input name="direccion" value="${esc(`${c.direccion}, ${c.ciudad}`)}"></label>
    <h2>3. Pago (simulado)</h2>
    <div class="form-grid">
      <label>Titular de la tarjeta *<input name="titular" required value="${esc(`${c.nombres} ${c.apellidos}`)}"></label>
      <label>Número de tarjeta (ficticio) *<input name="tarjeta" inputmode="numeric" placeholder="4242 4242 4242 4242" required></label>
      <label>Vencimiento (MM/AA) *<input name="vence" placeholder="12/28" required></label>
      <label>CVV *<input name="cvv" inputmode="numeric" placeholder="123" required></label>
    </div>
    <div class="form-error" hidden></div>
    <button class="btn primary big block" type="submit">Pagar (simulado)</button>
  </form>
  <aside class="card summary" id="sum"></aside></div>`;
  const form = $('#pay');
  const drawSum = () => {
    const t = calcularTotales(cart, formData(form).metodo_entrega);
    $('#sum').innerHTML = `<h2>Tu pedido</h2><ul class="mini">${t.lineas.map((l) => `<li><span>${l.cantidad} × ${esc(l.producto.nombre)}</span><b>${money(l.subtotal)}</b></li>`).join('')}</ul>
      <dl><dt>Subtotal</dt><dd>${money(t.subtotal)}</dd><dt>IVA 15 %</dt><dd>${money(t.iva)}</dd><dt>Envío</dt><dd>${money(t.envio)}</dd><dt class="total">Total</dt><dd class="total">${money(t.total)}</dd></dl>`;
  };
  $$('input[name=metodo_entrega]', form).forEach((r) => r.onchange = drawSum); drawSum();
  form.onsubmit = (e) => {
    e.preventDefault(); const d = formData(form); const err = $('.form-error', form); err.hidden = true;
    $$('.invalid', form).forEach((x) => x.classList.remove('invalid'));
    const bad = (name, msg) => { $(`[name=${name}]`, form).classList.add('invalid'); throw new Error(msg); };
    try {
      if (!d.titular.trim()) bad('titular', 'Ingrese el titular de la tarjeta.');
      if (!/^\d{16}$/.test(d.tarjeta.replace(/\s/g, ''))) bad('tarjeta', 'El número de tarjeta debe tener 16 dígitos.');
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(d.vence.trim())) bad('vence', 'El vencimiento debe tener el formato MM/AA.');
      if (!/^\d{3}$/.test(d.cvv)) bad('cvv', 'El CVV debe tener 3 dígitos.');
      if (d.metodo_entrega === 'Envío a domicilio' && !d.direccion.trim()) bad('direccion', 'Ingrese la dirección de entrega.');
      const ref = 'SIM-' + Math.random().toString(36).slice(2, 8).toUpperCase() + '-' + d.tarjeta.replace(/\s/g, '').slice(-4);
      const vid = registrarVenta(u.cliente_id, cart, { metodo_entrega: d.metodo_entrega, direccion: d.metodo_entrega === 'Envío a domicilio' ? d.direccion : '', referencia: ref });
      S.cart = []; toast('¡Pago simulado aprobado! Compra registrada.');
      go('#/comprobante/' + vid);
    } catch (ex) { err.textContent = ex.message; err.hidden = false; err.scrollIntoView({ block: 'center' }); }
  };
});

function comprobanteHTML(v) {
  const det = q('SELECT d.*, p.nombre, p.codigo FROM detalle_venta d JOIN productos p ON p.id = d.producto_id WHERE d.venta_id = ?', [v.id]);
  const c = q1('SELECT * FROM clientes WHERE id = ?', [v.cliente_id]);
  return `<div class="voucher" id="voucher">
    <div class="voucher-head"><div><h2>Mi Cervecería Nacional</h2><small>Proyecto académico · Guayaquil, Ecuador</small></div>
      <div class="right"><span class="tag ${v.estado === 'Pagada' ? 'ok' : 'bad'}">${esc(v.estado)}</span><h3>Comprobante de venta</h3><b class="vnum">${esc(v.numero)}</b></div></div>
    <div class="voucher-grid"><div><b>Cliente</b><br>${esc(c.nombres)} ${esc(c.apellidos)}<br>CI/RUC: ${esc(c.identificacion)}<br>${esc(c.email)}</div>
      <div><b>Pedido</b><br>Fecha: ${fFecha(v.fecha)}<br>Entrega: ${esc(v.metodo_entrega)}${v.direccion_entrega ? '<br>' + esc(v.direccion_entrega) : ''}<br>Pago: ${esc(v.metodo_pago)}<br>Ref.: ${esc(v.referencia_pago)}</div></div>
    <table class="table"><thead><tr><th>Código</th><th>Producto</th><th>Cant.</th><th>P. unit.</th><th>Subtotal</th></tr></thead><tbody>
      ${det.map((d) => `<tr><td>${esc(d.codigo)}</td><td>${esc(d.nombre)}</td><td>${d.cantidad}</td><td>${money(d.precio_unitario)}</td><td>${money(d.subtotal)}</td></tr>`).join('')}
    </tbody></table>
    <dl class="totals"><dt>Subtotal</dt><dd>${money(v.subtotal)}</dd><dt>IVA 15 %</dt><dd>${money(v.iva)}</dd><dt>Envío</dt><dd>${money(v.envio)}</dd><dt class="total">Total</dt><dd class="total">${money(v.total)}</dd></dl>
    <p class="fine">PAGO SIMULADO — Este comprobante es un documento de prueba de un proyecto académico; no es una factura ni acredita un pago real.</p></div>`;
}
route('/comprobante', (main, id) => {
  const u = S.user; const v = q1('SELECT * FROM ventas WHERE id = ?', [+id]);
  if (!v || !u || (u.rol !== 'admin' && u.cliente_id !== v.cliente_id)) { main.innerHTML = '<div class="card narrow"><h2>Comprobante no disponible</h2><p>Inicie sesión con la cuenta que realizó la compra.</p></div>'; return; }
  main.innerHTML = `<div class="notice ok no-print">✔ Compra registrada con el número <b>${esc(v.numero)}</b>. Guarde este comprobante.</div>
    ${comprobanteHTML(v)}
    <div class="row no-print"><button class="btn primary" onclick="window.print()">Imprimir / guardar PDF</button><a class="btn ghost" href="#/${u.rol === 'admin' ? 'admin/ventas' : 'mis-compras'}">${u.rol === 'admin' ? 'Volver a ventas' : 'Ver mis compras'}</a><a class="btn ghost" href="#/catalogo">Seguir comprando</a></div>`;
});

route('/mis-compras', (main) => {
  const u = S.user;
  if (!u || u.rol !== 'cliente') { main.innerHTML = '<div class="card narrow"><h2>Mis compras</h2><p>Inicie sesión como cliente para ver sus compras.</p><a class="btn primary" href="#/login">Ingresar</a></div>'; return; }
  const c = q1('SELECT * FROM clientes WHERE id = ?', [u.cliente_id]);
  const vs = q('SELECT * FROM ventas WHERE cliente_id = ? ORDER BY fecha DESC', [u.cliente_id]);
  main.innerHTML = `<h1>Mis compras</h1><p class="muted">${esc(c.nombres)} ${esc(c.apellidos)} · ${esc(c.email)}</p>
  <div class="card">${vs.length ? `<table class="table"><thead><tr><th>N.º</th><th>Fecha</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>
    ${vs.map((v) => `<tr><td>${esc(v.numero)}</td><td>${fFecha(v.fecha)}</td><td>${money(v.total)}</td><td><span class="tag ${v.estado === 'Pagada' ? 'ok' : 'bad'}">${esc(v.estado)}</span></td><td><a href="#/comprobante/${v.id}">Ver comprobante</a></td></tr>`).join('')}
  </tbody></table>` : '<p>Aún no tiene compras. <a href="#/catalogo">Ir al catálogo</a></p>'}</div>`;
});

function nextFromHash() { const m = location.hash.match(/next=([\w-]+)/); return m ? m[1] : ''; }
route('/login', (main) => {
  const next = nextFromHash();
  main.innerHTML = `<div class="card narrow"><h1>Ingresar</h1>
    <form id="f" novalidate><label>Correo electrónico<input name="email" type="email" autocomplete="username" required></label>
    <label>Contraseña<input name="password" type="password" autocomplete="current-password" required></label>
    <div class="form-error" hidden></div><button class="btn primary block">Ingresar</button></form>
    <p class="center">¿No tienes cuenta? <a href="#/registro${next ? '?next=' + next : ''}">Regístrate aquí</a></p>
    <details class="demo"><summary>Cuentas de demostración</summary><p>Administrador: <code>admin@cerveceria.test</code> / <code>admin123</code><br>Cliente: <code>maria.torres@example.com</code> / <code>cliente123</code></p></details></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const d = formData(e.target); const err = $('.form-error', main);
    try { const u = await login(d.email, d.password); S.user = u; toast('Bienvenido/a.');
      go(next === 'checkout' ? '#/checkout' : u.rol === 'admin' ? '#/admin' : (S.cart.length ? '#/carrito' : '#/catalogo')); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
});

route('/registro', (main) => {
  const next = nextFromHash();
  main.innerHTML = `<div class="card medium"><h1>Crear cuenta de cliente</h1>
    <p class="muted">Todos los campos son obligatorios. Use datos ficticios: es un proyecto académico (no use su contraseña real).</p>
    <form id="f" novalidate><div class="form-grid">
      <label>Cédula o RUC *<input name="identificacion" inputmode="numeric" maxlength="13" required placeholder="10 dígitos"></label>
      <label>Teléfono *<input name="telefono" inputmode="tel" maxlength="10" required placeholder="0991234567"></label>
      <label>Nombres *<input name="nombres" required></label>
      <label>Apellidos *<input name="apellidos" required></label>
      <label class="span2">Correo electrónico *<input name="email" type="email" required autocomplete="email"></label>
      <label>Dirección *<input name="direccion" required></label>
      <label>Ciudad *<input name="ciudad" required value="Guayaquil"></label>
      <label>Contraseña * (mín. 6)<input name="password" type="password" required autocomplete="new-password"></label>
      <label>Repetir contraseña *<input name="password2" type="password" required autocomplete="new-password"></label>
    </div><div class="form-error" hidden></div><button class="btn primary big block">Crear cuenta</button></form>
    <p class="center">¿Ya tienes cuenta? <a href="#/login">Ingresa</a></p>
    <p class="hint">Cédula de prueba válida: <code>0912345675</code></p></div>`;
  $('#f').onsubmit = async (e) => {
    e.preventDefault(); const d = formData(e.target); const err = $('.form-error', main);
    $$('.invalid', main).forEach((x) => x.classList.remove('invalid'));
    Object.entries(d).forEach(([k, v]) => { if (!String(v).trim()) $(`[name=${k}]`, main)?.classList.add('invalid'); });
    try {
      await registrarCliente(d);
      S.user = await login(d.email, d.password);
      toast('¡Cuenta creada! Ya puedes comprar.');
      go(next === 'checkout' ? '#/checkout' : '#/catalogo');
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
});

/* =====================================================================
   PARTE ADMINISTRATIVA
   ===================================================================== */
function adminPage(main, title, actionsHTML, bodyHTML) {
  main.innerHTML = `<div class="section-head"><h1>${title}</h1><div class="row">${actionsHTML || ''}</div></div>${bodyHTML}`;
}
const todayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

route('/admin', (main) => {
  if (!requireAdmin(main)) return;
  const hoy = q1("SELECT COUNT(*) AS n, IFNULL(SUM(total),0) AS t FROM ventas WHERE estado='Pagada' AND fecha >= ?", [todayStart()]);
  const tot = q1("SELECT COUNT(*) AS n, IFNULL(SUM(total),0) AS t FROM ventas WHERE estado='Pagada'");
  const nCli = q1('SELECT COUNT(*) AS n FROM clientes').n;
  const bajos = q('SELECT * FROM productos WHERE activo=1 AND stock <= stock_minimo ORDER BY stock');
  const dias = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i)); const e = new Date(d); e.setDate(e.getDate() + 1);
    return { label: d.toLocaleDateString('es-EC', { weekday: 'short', day: 'numeric' }), t: q1("SELECT IFNULL(SUM(total),0) AS t FROM ventas WHERE estado='Pagada' AND fecha >= ? AND fecha < ?", [d.toISOString(), e.toISOString()]).t }; });
  const max = Math.max(1, ...dias.map((d) => d.t));
  const top = q("SELECT p.nombre, SUM(d.cantidad) AS u, SUM(d.subtotal) AS s FROM detalle_venta d JOIN ventas v ON v.id=d.venta_id JOIN productos p ON p.id=d.producto_id WHERE v.estado='Pagada' GROUP BY p.id ORDER BY u DESC LIMIT 5");
  adminPage(main, 'Panel de administración', '<a class="btn primary" href="#/admin/ventas">Ventas del día</a>', `
  <div class="kpis">
    <div class="kpi"><span>Ventas de hoy</span><b>${hoy.n}</b><small>${money(hoy.t)}</small></div>
    <div class="kpi"><span>Ventas totales</span><b>${tot.n}</b><small>${money(tot.t)}</small></div>
    <div class="kpi"><span>Ticket promedio</span><b>${money(tot.n ? tot.t / tot.n : 0)}</b><small>total ÷ n.º de ventas</small></div>
    <div class="kpi"><span>Clientes registrados</span><b>${nCli}</b><small><a href="#/admin/clientes">ver clientes</a></small></div>
  </div>
  <div class="two-col even">
    <div class="card"><h2>Ventas de los últimos 7 días</h2><div class="bars">${dias.map((d) => `<div class="bar"><div style="height:${Math.round((d.t / max) * 100)}%" title="${money(d.t)}"></div><small>${money(d.t)}</small><span>${esc(d.label)}</span></div>`).join('')}</div></div>
    <div class="card"><h2>Productos más vendidos</h2>${top.length ? `<table class="table"><thead><tr><th>Producto</th><th>Unid.</th><th>Ventas</th></tr></thead><tbody>${top.map((t) => `<tr><td>${esc(t.nombre)}</td><td>${t.u}</td><td>${money(t.s)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Sin ventas.</p>'}</div>
  </div>
  <div class="card"><h2>Alertas de inventario (stock ≤ mínimo)</h2>${bajos.length ? `<table class="table"><thead><tr><th>Código</th><th>Producto</th><th>Stock</th><th>Mínimo</th><th></th></tr></thead><tbody>${bajos.map((p) => `<tr><td>${esc(p.codigo)}</td><td>${esc(p.nombre)}</td><td><span class="tag ${p.stock ? 'warn' : 'bad'}">${p.stock}</span></td><td>${p.stock_minimo}</td><td><a href="#/admin/compras">Reponer con orden de compra</a></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Sin alertas.</p>'}</div>`);
});

/* ----- ventas ----- */
route('/admin/ventas', (main) => {
  if (!requireAdmin(main)) return;
  const iso = (d) => d.toISOString().slice(0, 10);
  const hoyStr = iso(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
  adminPage(main, 'Ventas', '<button class="btn ghost" id="csv">Exportar CSV (Excel / Power BI)</button>', `
  <div class="card filters">
    <label>Desde<input type="date" id="d1" value="${hoyStr}"></label><label>Hasta<input type="date" id="d2" value="${hoyStr}"></label>
    <label>Cliente o N.º<input type="search" id="qv" placeholder="Buscar…"></label>
    <div class="row"><button class="btn small" data-r="hoy">Hoy</button><button class="btn small" data-r="7">7 días</button><button class="btn small" data-r="all">Todas</button></div>
  </div>
  <div class="kpis small" id="vk"></div><div class="card" id="vt"></div>`);
  const draw = () => {
    const d1 = $('#d1').value, d2 = $('#d2').value, s = $('#qv').value.trim();
    const p = []; let w = 'WHERE 1=1';
    if (d1) { w += ' AND v.fecha >= ?'; p.push(new Date(d1 + 'T00:00:00').toISOString()); }
    if (d2) { w += ' AND v.fecha < ?'; const e = new Date(d2 + 'T00:00:00'); e.setDate(e.getDate() + 1); p.push(e.toISOString()); }
    if (s) { w += " AND (v.numero LIKE ? OR c.nombres || ' ' || c.apellidos LIKE ? OR c.identificacion LIKE ?)"; p.push(`%${s}%`, `%${s}%`, `%${s}%`); }
    const rows = q(`SELECT v.*, c.nombres || ' ' || c.apellidos AS cliente, c.identificacion, (SELECT SUM(cantidad) FROM detalle_venta WHERE venta_id=v.id) AS unidades FROM ventas v JOIN clientes c ON c.id=v.cliente_id ${w} ORDER BY v.fecha DESC`, p);
    const pag = rows.filter((r) => r.estado === 'Pagada'); const tt = pag.reduce((a, r) => a + r.total, 0);
    $('#vk').innerHTML = `<div class="kpi"><span>Ventas pagadas</span><b>${pag.length}</b></div><div class="kpi"><span>Total vendido</span><b>${money(tt)}</b></div><div class="kpi"><span>Ticket promedio</span><b>${money(pag.length ? tt / pag.length : 0)}</b></div>`;
    $('#vt').innerHTML = rows.length ? `<table class="table"><thead><tr><th>N.º</th><th>Fecha</th><th>Cliente</th><th>Unid.</th><th>Total</th><th>Entrega</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><b>${esc(r.numero)}</b></td><td>${fFecha(r.fecha)}</td><td>${esc(r.cliente)}<br><small>${esc(r.identificacion)}</small></td><td>${r.unidades}</td><td>${money(r.total)}</td><td>${esc(r.metodo_entrega)}</td><td><span class="tag ${r.estado === 'Pagada' ? 'ok' : 'bad'}">${esc(r.estado)}</span></td>
        <td class="actions"><a href="#/comprobante/${r.id}">Detalle</a>${r.estado === 'Pagada' ? `<button class="link danger" data-anular="${r.id}">Anular</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No hay ventas en el período seleccionado.</p>';
    $$('[data-anular]', main).forEach((b) => b.onclick = () => confirmar('¿Anular esta venta? El stock de sus productos se devolverá al inventario.', () => { anularVenta(+b.dataset.anular); toast('Venta anulada y stock devuelto.'); draw(); }));
    main._rows = rows;
  };
  $$('[data-r]', main).forEach((b) => b.onclick = () => {
    const r = b.dataset.r; const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000);
    $('#d2').value = r === 'all' ? '' : iso(d);
    if (r === 'hoy') $('#d1').value = iso(d); else if (r === '7') { d.setDate(d.getDate() - 6); $('#d1').value = iso(d); } else $('#d1').value = '';
    draw();
  });
  ['#d1', '#d2'].forEach((s) => $(s).onchange = draw); $('#qv').oninput = draw;
  $('#csv').onclick = () => {
    const rows = q("SELECT v.numero, v.fecha, c.identificacion, c.nombres || ' ' || c.apellidos AS cliente, p.codigo, p.nombre AS producto, cat.nombre AS categoria, d.cantidad, d.precio_unitario, d.subtotal, d.iva, v.envio, v.total AS total_venta, v.metodo_entrega, v.estado FROM detalle_venta d JOIN ventas v ON v.id=d.venta_id JOIN clientes c ON c.id=v.cliente_id JOIN productos p ON p.id=d.producto_id JOIN categorias cat ON cat.id=p.categoria_id ORDER BY v.fecha");
    downloadCSV('ventas_detalle.csv', rows); toast('Archivo CSV descargado.');
  };
  draw();
});
function downloadCSV(name, rows) {
  if (!rows.length) return toast('No hay datos para exportar.', 'error');
  const cols = Object.keys(rows[0]);
  const csv = '﻿' + [cols.join(';'), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(';'))].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = name; a.click();
}

/* ----- clientes ----- */
function clienteForm(c = {}) {
  return `<div class="form-grid">
    <label>Cédula o RUC *<input name="identificacion" value="${esc(c.identificacion)}" required></label>
    <label>Teléfono<input name="telefono" value="${esc(c.telefono)}"></label>
    <label>Nombres *<input name="nombres" value="${esc(c.nombres)}" required></label>
    <label>Apellidos *<input name="apellidos" value="${esc(c.apellidos)}" required></label>
    <label class="span2">Correo *<input name="email" type="email" value="${esc(c.email)}" required></label>
    <label>Dirección<input name="direccion" value="${esc(c.direccion)}"></label>
    <label>Ciudad<input name="ciudad" value="${esc(c.ciudad)}"></label>
    <label class="check span2"><input type="checkbox" name="activo" ${c.activo === 0 ? '' : 'checked'}> Cliente activo (puede iniciar sesión y comprar)</label></div>`;
}
route('/admin/clientes', (main) => {
  if (!requireAdmin(main)) return;
  adminPage(main, 'Clientes', '<input type="search" id="qc" placeholder="Buscar cliente…" aria-label="Buscar cliente"><button class="btn primary" id="nuevo">+ Nuevo cliente</button>', '<div class="card" id="t"></div>');
  const draw = () => {
    const s = `%${$('#qc').value.trim()}%`;
    const rows = q(`SELECT c.*, (SELECT COUNT(*) FROM ventas v WHERE v.cliente_id=c.id AND v.estado='Pagada') AS compras, (SELECT IFNULL(SUM(total),0) FROM ventas v WHERE v.cliente_id=c.id AND v.estado='Pagada') AS gastado, (SELECT 1 FROM usuarios u WHERE u.cliente_id=c.id) AS cuenta
      FROM clientes c WHERE c.identificacion LIKE ? OR c.nombres LIKE ? OR c.apellidos LIKE ? OR c.email LIKE ? ORDER BY c.fecha_registro DESC`, [s, s, s, s]);
    $('#t').innerHTML = `<table class="table"><thead><tr><th>Identificación</th><th>Nombre</th><th>Correo / teléfono</th><th>Ciudad</th><th>Registro</th><th>Compras</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td>${esc(c.identificacion)}</td><td><b>${esc(c.nombres)} ${esc(c.apellidos)}</b>${c.cuenta ? '<br><small>con cuenta web</small>' : ''}</td><td>${esc(c.email)}<br><small>${esc(c.telefono)}</small></td><td>${esc(c.ciudad)}</td><td>${fDia(c.fecha_registro)}</td><td>${c.compras} · ${money(c.gastado)}</td><td><span class="tag ${c.activo ? 'ok' : 'bad'}">${c.activo ? 'Activo' : 'Inactivo'}</span></td>
      <td class="actions"><button class="link" data-e="${c.id}">Editar</button><button class="link danger" data-d="${c.id}">Eliminar</button></td></tr>`).join('')}</tbody></table>`;
    $$('[data-e]', main).forEach((b) => b.onclick = () => { const c = q1('SELECT * FROM clientes WHERE id=?', [+b.dataset.e]); modal('Editar cliente', clienteForm(c), (d) => { guardarCliente(d, c.id); toast('Cliente actualizado.'); draw(); }); });
    $$('[data-d]', main).forEach((b) => b.onclick = () => confirmar('¿Eliminar este cliente y su cuenta? Esta acción no se puede deshacer.', () => { eliminarCliente(+b.dataset.d); toast('Cliente eliminado.'); draw(); }));
  };
  $('#qc').oninput = draw;
  $('#nuevo').onclick = () => modal('Nuevo cliente', clienteForm(), (d) => { guardarCliente(d); toast('Cliente creado.'); draw(); });
  draw();
});

/* ----- categorías ----- */
const catForm = (c = {}) => `<label>Nombre *<input name="nombre" value="${esc(c.nombre)}" required></label><label>Descripción<textarea name="descripcion" rows="2">${esc(c.descripcion)}</textarea></label><label class="check"><input type="checkbox" name="activo" ${c.activo === 0 ? '' : 'checked'}> Visible en la tienda</label>`;
route('/admin/categorias', (main) => {
  if (!requireAdmin(main)) return;
  adminPage(main, 'Categorías', '<button class="btn primary" id="nuevo">+ Nueva categoría</button>', '<div class="card" id="t"></div>');
  const draw = () => {
    const rows = q('SELECT c.*, (SELECT COUNT(*) FROM productos p WHERE p.categoria_id=c.id) AS n FROM categorias c ORDER BY c.id');
    $('#t').innerHTML = `<table class="table"><thead><tr><th>ID</th><th>Nombre</th><th>Descripción</th><th>Productos</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td>${c.id}</td><td><b>${esc(c.nombre)}</b></td><td>${esc(c.descripcion)}</td><td>${c.n}</td><td><span class="tag ${c.activo ? 'ok' : 'bad'}">${c.activo ? 'Visible' : 'Oculta'}</span></td><td class="actions"><button class="link" data-e="${c.id}">Editar</button><button class="link danger" data-d="${c.id}">Eliminar</button></td></tr>`).join('')}</tbody></table>`;
    $$('[data-e]', main).forEach((b) => b.onclick = () => { const c = q1('SELECT * FROM categorias WHERE id=?', [+b.dataset.e]); modal('Editar categoría', catForm(c), (d) => { guardarCategoria(d, c.id); toast('Categoría actualizada.'); draw(); }); });
    $$('[data-d]', main).forEach((b) => b.onclick = () => confirmar('¿Eliminar esta categoría?', () => { eliminarCategoria(+b.dataset.d); toast('Categoría eliminada.'); draw(); }));
  };
  $('#nuevo').onclick = () => modal('Nueva categoría', catForm(), (d) => { guardarCategoria(d); toast('Categoría creada.'); draw(); });
  draw();
});

/* ----- productos ----- */
function prodForm(p = {}) {
  const cats = q('SELECT * FROM categorias ORDER BY nombre');
  return `<div class="form-grid">
    <label>Código *<input name="codigo" value="${esc(p.codigo)}" required placeholder="CNV-301"></label>
    <label>Categoría *<select name="categoria_id" required><option value="">Seleccione…</option>${cats.map((c) => `<option value="${c.id}" ${c.id === p.categoria_id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
    <label class="span2">Nombre *<input name="nombre" value="${esc(p.nombre)}" required></label>
    <label class="span2">Descripción<textarea name="descripcion" rows="2">${esc(p.descripcion)}</textarea></label>
    <label>Precio de venta (sin IVA) *<input name="precio" type="number" step="0.01" min="0.01" value="${p.precio ?? ''}" required></label>
    <label>Costo<input name="costo" type="number" step="0.01" min="0" value="${p.costo ?? ''}"></label>
    <label>Stock mínimo<input name="stock_minimo" type="number" min="0" value="${p.stock_minimo ?? 5}"></label>
    ${p.id ? `<label>Stock actual<input value="${p.stock}" disabled><small>Se modifica con compras y ventas (ver Inventario).</small></label>` : '<label>Stock inicial<input name="stock_inicial" type="number" min="0" value="0"></label>'}
    <label class="span2">Imagen ${p.id ? '(dejar vacío para conservar la actual)' : ''}<input name="imagen_file" type="file" accept="image/*"></label>
    ${p.imagen ? `<img src="${imgSrc(p)}" alt="" class="thumb">` : ''}
    <label class="check span2"><input type="checkbox" name="activo" ${p.activo === 0 ? '' : 'checked'}> Publicado en el catálogo</label></div>`;
}
async function submitProd(d, form, id) {
  d.imagen = await imageToDataURL($('[name=imagen_file]', form).files[0]);
  guardarProducto(d, id);
}
route('/admin/productos', (main) => {
  if (!requireAdmin(main)) return;
  adminPage(main, 'Productos', '<input type="search" id="qp" placeholder="Buscar producto…" aria-label="Buscar producto"><button class="btn primary" id="nuevo">+ Nuevo producto</button>', '<div class="card" id="t"></div>');
  const draw = () => {
    const s = `%${$('#qp').value.trim()}%`;
    const rows = q('SELECT p.*, c.nombre AS categoria FROM productos p JOIN categorias c ON c.id=p.categoria_id WHERE p.nombre LIKE ? OR p.codigo LIKE ? ORDER BY p.codigo', [s, s]);
    $('#t').innerHTML = `<table class="table"><thead><tr><th></th><th>Código</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Costo</th><th>Stock</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map((p) => `<tr><td><img src="${imgSrc(p)}" alt="" class="thumb-s"></td><td>${esc(p.codigo)}</td><td><b>${esc(p.nombre)}</b></td><td>${esc(p.categoria)}</td><td>${money(p.precio)}</td><td>${money(p.costo)}</td><td><span class="tag ${p.stock === 0 ? 'bad' : p.stock <= p.stock_minimo ? 'warn' : 'ok'}">${p.stock}</span></td><td>${p.activo ? 'Publicado' : 'Oculto'}</td>
      <td class="actions"><button class="link" data-e="${p.id}">Editar</button><button class="link danger" data-d="${p.id}">Eliminar</button></td></tr>`).join('')}</tbody></table>`;
    $$('[data-e]', main).forEach((b) => b.onclick = () => { const p = q1('SELECT * FROM productos WHERE id=?', [+b.dataset.e]); modal('Editar producto', prodForm(p), async (d, f) => { await submitProd(d, f, p.id); toast('Producto actualizado.'); draw(); }); });
    $$('[data-d]', main).forEach((b) => b.onclick = () => confirmar('¿Eliminar este producto?', () => { eliminarProducto(+b.dataset.d); toast('Producto eliminado.'); draw(); }));
  };
  $('#qp').oninput = draw;
  $('#nuevo').onclick = () => modal('Nuevo producto', prodForm(), async (d, f) => { await submitProd(d, f); toast('Producto creado.'); draw(); });
  draw();
});

/* ----- proveedores ----- */
const provForm = (p = {}) => `<div class="form-grid"><label>RUC * (13 dígitos)<input name="ruc" value="${esc(p.ruc)}" required></label><label>Teléfono<input name="telefono" value="${esc(p.telefono)}"></label><label class="span2">Razón social *<input name="nombre" value="${esc(p.nombre)}" required></label><label class="span2">Correo<input name="email" type="email" value="${esc(p.email)}"></label></div>`;
route('/admin/proveedores', (main) => {
  if (!requireAdmin(main)) return;
  adminPage(main, 'Proveedores', '<button class="btn primary" id="nuevo">+ Nuevo proveedor</button>', '<div class="card" id="t"></div>');
  const draw = () => {
    const rows = q('SELECT p.*, (SELECT COUNT(*) FROM compras c WHERE c.proveedor_id=p.id) AS n FROM proveedores p ORDER BY p.nombre');
    $('#t').innerHTML = `<table class="table"><thead><tr><th>RUC</th><th>Razón social</th><th>Contacto</th><th>Órdenes</th><th></th></tr></thead><tbody>
      ${rows.map((p) => `<tr><td>${esc(p.ruc)}</td><td><b>${esc(p.nombre)}</b></td><td>${esc(p.telefono)}<br><small>${esc(p.email)}</small></td><td>${p.n}</td><td class="actions"><button class="link" data-e="${p.id}">Editar</button><button class="link danger" data-d="${p.id}">Eliminar</button></td></tr>`).join('')}</tbody></table>`;
    $$('[data-e]', main).forEach((b) => b.onclick = () => { const p = q1('SELECT * FROM proveedores WHERE id=?', [+b.dataset.e]); modal('Editar proveedor', provForm(p), (d) => { guardarProveedor(d, p.id); toast('Proveedor actualizado.'); draw(); }); });
    $$('[data-d]', main).forEach((b) => b.onclick = () => confirmar('¿Eliminar este proveedor?', () => { eliminarProveedor(+b.dataset.d); toast('Proveedor eliminado.'); draw(); }));
  };
  $('#nuevo').onclick = () => modal('Nuevo proveedor', provForm(), (d) => { guardarProveedor(d); toast('Proveedor creado.'); draw(); });
  draw();
});

/* ----- compras (orden de compra → recepción → stock) ----- */
route('/admin/compras', (main) => {
  if (!requireAdmin(main)) return;
  adminPage(main, 'Compras e ingreso a inventario', '<button class="btn primary" id="nuevo">+ Nueva orden de compra</button>',
    '<div class="notice">Flujo: <b>1.</b> crear la orden de compra (Pendiente) → <b>2.</b> «Recibir» cuando llega la mercadería → el stock <b>aumenta</b> y se registra la entrada en el kardex.</div><div class="card" id="t"></div>');
  const draw = () => {
    const rows = q(`SELECT c.*, p.nombre AS proveedor, (SELECT GROUP_CONCAT(d.cantidad || ' × ' || pr.nombre, '; ') FROM detalle_compra d JOIN productos pr ON pr.id=d.producto_id WHERE d.compra_id=c.id) AS items FROM compras c JOIN proveedores p ON p.id=c.proveedor_id ORDER BY c.fecha DESC`);
    $('#t').innerHTML = rows.length ? `<table class="table"><thead><tr><th>N.º</th><th>Fecha</th><th>Proveedor</th><th>Productos</th><th>Total</th><th>Estado</th><th></th></tr></thead><tbody>
      ${rows.map((c) => `<tr><td><b>${esc(c.numero)}</b></td><td>${fFecha(c.fecha)}</td><td>${esc(c.proveedor)}</td><td>${esc(c.items)}</td><td>${money(c.total)}</td><td><span class="tag ${c.estado === 'Recibida' ? 'ok' : c.estado === 'Pendiente' ? 'warn' : 'bad'}">${esc(c.estado)}</span></td>
      <td class="actions">${c.estado === 'Pendiente' ? `<button class="btn small primary" data-r="${c.id}">Recibir</button><button class="link danger" data-a="${c.id}">Anular</button>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Sin órdenes de compra.</p>';
    $$('[data-r]', main).forEach((b) => b.onclick = () => confirmar('¿Confirmar la recepción de la mercadería? El stock de los productos aumentará.', () => { recibirCompra(+b.dataset.r); toast('Mercadería recibida: stock actualizado.'); draw(); }));
    $$('[data-a]', main).forEach((b) => b.onclick = () => confirmar('¿Anular esta orden de compra?', () => { anularCompra(+b.dataset.a); toast('Orden anulada.'); draw(); }));
  };
  $('#nuevo').onclick = () => {
    const provs = q('SELECT * FROM proveedores ORDER BY nombre'); const prods = q('SELECT * FROM productos ORDER BY nombre');
    const line = () => `<div class="po-line"><select name="producto" aria-label="Producto"><option value="">Producto…</option>${prods.map((p) => `<option value="${p.id}" data-costo="${p.costo}">${esc(p.nombre)} (stock ${p.stock})</option>`).join('')}</select><input name="cantidad" type="number" min="1" placeholder="Cant." aria-label="Cantidad"><input name="costo" type="number" step="0.01" min="0" placeholder="Costo u." aria-label="Costo unitario"><button type="button" class="icon-btn" data-del aria-label="Quitar">✕</button></div>`;
    const form = modal('Nueva orden de compra', `<label>Proveedor *<select name="proveedor_id" required><option value="">Seleccione…</option>${provs.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></label>
      <div id="lines">${line()}</div><button type="button" class="btn small ghost" id="addl">+ Agregar producto</button>`,
    (d, f) => {
      const items = $$('.po-line', f).map((l) => ({ producto_id: +$('[name=producto]', l).value, cantidad: parseInt($('[name=cantidad]', l).value, 10), costo_unitario: +$('[name=costo]', l).value }));
      crearCompra(+d.proveedor_id, items); toast('Orden de compra creada (Pendiente).'); draw();
    }, 'Crear orden');
    const bindLines = () => $$('.po-line', form).forEach((l) => {
      $('[data-del]', l).onclick = () => { if ($$('.po-line', form).length > 1) l.remove(); };
      $('[name=producto]', l).onchange = (e) => { const o = e.target.selectedOptions[0]; if (o?.dataset.costo) $('[name=costo]', l).value = o.dataset.costo; };
    });
    $('#addl', form).onclick = () => { $('#lines', form).insertAdjacentHTML('beforeend', line()); bindLines(); };
    bindLines();
  };
  draw();
});

/* ----- inventario / kardex ----- */
route('/admin/inventario', (main) => {
  if (!requireAdmin(main)) return;
  const prods = q('SELECT p.*, c.nombre AS categoria FROM productos p JOIN categorias c ON c.id=p.categoria_id ORDER BY p.codigo');
  adminPage(main, 'Inventario', '', `
  <div class="card"><h2>Existencias actuales</h2><table class="table"><thead><tr><th>Código</th><th>Producto</th><th>Categoría</th><th>Stock</th><th>Mínimo</th><th>Valor (costo)</th><th>Estado</th></tr></thead><tbody>
    ${prods.map((p) => `<tr><td>${esc(p.codigo)}</td><td>${esc(p.nombre)}</td><td>${esc(p.categoria)}</td><td><b>${p.stock}</b></td><td>${p.stock_minimo}</td><td>${money(p.stock * p.costo)}</td><td><span class="tag ${p.stock === 0 ? 'bad' : p.stock <= p.stock_minimo ? 'warn' : 'ok'}">${p.stock === 0 ? 'Agotado' : p.stock <= p.stock_minimo ? 'Reponer' : 'Normal'}</span></td></tr>`).join('')}
  </tbody></table></div>
  <div class="card"><div class="section-head"><h2>Kardex (movimientos de entrada y salida)</h2><select id="kp" aria-label="Filtrar por producto"><option value="">Todos los productos</option>${prods.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select></div><div id="k"></div></div>`);
  const draw = () => {
    const pid = $('#kp').value;
    const rows = q(`SELECT m.*, p.nombre FROM movimientos_inventario m JOIN productos p ON p.id=m.producto_id ${pid ? 'WHERE m.producto_id = ?' : ''} ORDER BY m.fecha DESC, m.id DESC LIMIT 200`, pid ? [pid] : []);
    $('#k').innerHTML = `<table class="table"><thead><tr><th>Fecha</th><th>Producto</th><th>Tipo</th><th>Motivo</th><th>Referencia</th><th>Cantidad</th><th>Saldo</th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td>${fFecha(m.fecha)}</td><td>${esc(m.nombre)}</td><td><span class="tag ${m.tipo === 'Entrada' ? 'ok' : 'warn'}">${m.tipo}</span></td><td>${esc(m.motivo)}</td><td>${esc(m.referencia)}</td><td>${m.tipo === 'Entrada' ? '+' : '−'}${m.cantidad}</td><td><b>${m.saldo}</b></td></tr>`).join('')}</tbody></table>`;
  };
  $('#kp').onchange = draw; draw();
});

/* ----- base de datos ----- */
route('/admin/bd', (main) => {
  if (!requireAdmin(main)) return;
  const tablas = q("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid");
  const rel = [];
  tablas.forEach((t) => q(`PRAGMA foreign_key_list(${t.name})`).forEach((f) => rel.push(`${t.name}.${f.from} → ${f.table}.${f.to}`)));
  adminPage(main, 'Base de datos', '<button class="btn ghost" id="dl">Descargar base (.sqlite)</button><button class="btn danger" id="reset">Restablecer datos de demostración</button>', `
  <div class="notice">Base de datos relacional <b>SQLite</b> (sql.js) que se ejecuta en el navegador y se guarda en el almacenamiento local. Integridad: claves primarias, claves foráneas (<code>PRAGMA foreign_keys = ON</code>), restricciones <code>UNIQUE</code> y <code>CHECK</code> (p. ej. <code>stock &gt;= 0</code>) y transacciones en cada venta y compra.</div>
  <div class="two-col even"><div class="card"><h2>Tablas y registros</h2><table class="table"><thead><tr><th>Tabla</th><th>Registros</th></tr></thead><tbody>
    ${tablas.map((t) => `<tr><td><button class="link" data-t="${t.name}">${t.name}</button></td><td>${q1(`SELECT COUNT(*) AS n FROM ${t.name}`).n}</td></tr>`).join('')}</tbody></table></div>
    <div class="card"><h2>Relaciones (claves foráneas)</h2><ul class="rel">${rel.map((r) => `<li><code>${esc(r)}</code></li>`).join('')}</ul></div></div>
  <div class="card"><h2>Consulta SQL (solo lectura)</h2><textarea id="sql" rows="3">SELECT v.numero, c.nombres, c.apellidos, v.total, v.estado FROM ventas v JOIN clientes c ON c.id = v.cliente_id ORDER BY v.fecha DESC;</textarea><button class="btn primary" id="run">Ejecutar</button><div id="res"></div></div>
  <div class="card"><h2>Esquema (DDL)</h2><pre class="ddl">${tablas.map((t) => esc(t.sql) + ';').join('\n\n')}</pre></div>`);
  const showTable = (sql) => {
    try {
      if (!/^\s*(select|pragma|with)\b/i.test(sql)) throw new Error('Solo se permiten consultas SELECT.');
      const rows = q(sql).slice(0, 200);
      $('#res').innerHTML = rows.length ? `<div class="scroll"><table class="table"><thead><tr>${Object.keys(rows[0]).map((k) => `<th>${esc(k)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${esc(String(v ?? '').startsWith('data:image') ? '[imagen]' : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin resultados.</p>';
    } catch (e) { $('#res').innerHTML = `<p class="form-error">${esc(e.message)}</p>`; }
  };
  $('#run').onclick = () => showTable($('#sql').value);
  $$('[data-t]', main).forEach((b) => b.onclick = () => { $('#sql').value = `SELECT * FROM ${b.dataset.t} LIMIT 50;`; showTable($('#sql').value); $('#sql').scrollIntoView({ block: 'center' }); });
  $('#dl').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([db.export()])); a.download = 'cerveceria.sqlite'; a.click(); };
  $('#reset').onclick = () => confirmar('Se borrarán todos los datos de este navegador (clientes, ventas, compras) y se cargarán los datos de demostración.', async () => { await resetDB(); S.cart = []; S.user = null; toast('Datos de demostración restablecidos.'); go('#/'); });
});

/* ---------- arranque ---------- */
(async () => {
  try { await initDB(); }
  catch (e) { $('#main').innerHTML = `<div class="card"><h2>No se pudo iniciar la base de datos</h2><p>${esc(e.message)}</p></div>`; return; }
  render();
})();
