# -*- coding: utf-8 -*-
"""Pruebas P01-P05 sobre la lógica de negocio del carrito (servidor)."""
from odoo.exceptions import ValidationError
from odoo.tests import TransactionCase, tagged

from odoo.addons.website.tools import MockRequest


@tagged('post_install', '-at_install', 'cerveceria')
class TestCarrito(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.website = cls.env.ref('website.default_website')
        cls.lager = cls.env.ref('cerveceria_ecommerce.product_lager').product_variant_id
        cls.ipa = cls.env.ref('cerveceria_ecommerce.product_ipa').product_variant_id
        cls.stout = cls.env.ref('cerveceria_ecommerce.product_stout').product_variant_id
        cls.pilsner = cls.env.ref('cerveceria_ecommerce.product_pilsner').product_variant_id
        cls.cliente = cls.env['res.partner'].create({
            'name': 'Cliente Prueba', 'email': 'cliente.prueba@example.com'})
        cls.env['ir.config_parameter'].sudo().set_param(
            'cerveceria_ecommerce.max_unidades', 24)

    def _carrito(self):
        return self.env['sale.order'].create({
            'partner_id': self.cliente.id,
            'website_id': self.website.id,
        })

    def _update(self, order, product, **kw):
        with MockRequest(self.env, website=self.website, sale_order_id=order.id):
            return order._cart_update(product_id=product.id, **kw)

    def _linea(self, order, product):
        return order.order_line.filtered(lambda l: l.product_id == product)

    def test_00_catalogo(self):
        """RF-01: al menos 8 productos publicados y 2 categorías."""
        productos = self.env['product.template'].search([
            ('default_code', '=like', 'CNV-%'), ('is_published', '=', True)])
        self.assertGreaterEqual(len(productos), 8)
        self.assertGreaterEqual(len(productos.public_categ_ids), 2)
        self.assertEqual(self.stout.qty_available, 5)

    def test_p01_agregar_dos_articulos(self):
        order = self._carrito()
        self._update(order, self.lager, add_qty=2)
        self._update(order, self.ipa, add_qty=1)
        self.assertEqual(len(order.order_line), 2)
        self.assertEqual(self._linea(order, self.lager).product_uom_qty, 2)
        # Precios calculados en el servidor desde la lista de precios
        self.assertAlmostEqual(order.amount_untaxed, 2 * 1.75 + 2.50)
        # IVA 15 % (l10n_ec) calculado por el servidor
        # (redondeo por línea: puede diferir 1 centavo del cálculo global)
        self.assertAlmostEqual(order.amount_tax, order.amount_untaxed * 0.15, delta=0.02)
        self.assertAlmostEqual(order.amount_total, order.amount_untaxed + order.amount_tax)

    def test_p02_cambiar_cantidad(self):
        order = self._carrito()
        self._update(order, self.lager, add_qty=2)
        self._update(order, self.ipa, add_qty=1)
        total_antes = order.amount_total
        self._update(order, self.lager, set_qty=5, line_id=self._linea(order, self.lager).id)
        self.assertEqual(self._linea(order, self.lager).product_uom_qty, 5)
        self.assertAlmostEqual(order.amount_untaxed, 5 * 1.75 + 2.50)
        self.assertGreater(order.amount_total, total_antes)

    def test_p03_eliminar_articulo(self):
        order = self._carrito()
        self._update(order, self.lager, add_qty=2)
        self._update(order, self.ipa, add_qty=1)
        total_antes = order.amount_total
        self._update(order, self.ipa, add_qty=None, set_qty=0, line_id=self._linea(order, self.ipa).id)
        self.assertFalse(self._linea(order, self.ipa))
        self.assertLess(order.amount_total, total_antes)
        self.assertAlmostEqual(order.amount_untaxed, 2 * 1.75)

    def test_p04_exceso_de_stock(self):
        """Stout tiene 5 en stock: pedir 8 se ajusta a 5 con mensaje."""
        order = self._carrito()
        res = self._update(order, self.stout, add_qty=8)
        self.assertEqual(self._linea(order, self.stout).product_uom_qty, 5)
        self.assertTrue(res['warning'])
        # Producto agotado: no se agrega
        res = self._update(order, self.pilsner, add_qty=1)
        self.assertFalse(self._linea(order, self.pilsner))
        self.assertTrue(res['warning'])

    def test_p04b_stock_cambia_antes_de_pagar(self):
        """Si el stock baja mientras el cliente compra, no se deja pasar al pago."""
        order = self._carrito()
        self._update(order, self.stout, add_qty=5)
        warehouse = self.env['stock.warehouse'].search(
            [('company_id', '=', self.env.company.id)], limit=1)
        self.env['stock.quant'].with_context(inventory_mode=True).create({
            'product_id': self.stout.id,
            'location_id': warehouse.lot_stock_id.id,
            'inventory_quantity': 2,
        }).action_apply_inventory()
        with self.assertRaises(ValidationError):
            order._check_cart_is_ready_to_be_paid()

    def test_control_maximo_unidades(self):
        order = self._carrito()
        res = self._update(order, self.lager, add_qty=30)
        self.assertEqual(self._linea(order, self.lager).product_uom_qty, 24)
        self.assertIn('24', res['warning'])

    def test_control_constraint_servidor(self):
        """Aunque se salte la página (RPC directo), no se aceptan cantidades inválidas."""
        order = self._carrito()
        self._update(order, self.lager, add_qty=1)
        linea = self._linea(order, self.lager)
        with self.assertRaises(ValidationError):
            linea.product_uom_qty = -3
        with self.assertRaises(ValidationError):
            linea.product_uom_qty = 100

    def test_p05_confirmar_pedido_y_kpi(self):
        order = self._carrito()
        self._update(order, self.lager, add_qty=2)
        self._update(order, self.ipa, add_qty=2)
        order.action_confirm()
        self.assertEqual(order.state, 'sale')
        self.assertTrue(order.name.startswith('S'))
        self.env.flush_all()
        kpi = self.env['cerveceria.kpi.tienda'].search([('order_id', '=', order.id)])
        self.assertEqual(kpi.canal, 'tienda')
        self.assertAlmostEqual(kpi.importe_total, order.amount_total)
