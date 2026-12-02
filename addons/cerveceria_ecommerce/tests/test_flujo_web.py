# -*- coding: utf-8 -*-
"""Prueba de extremo a extremo por HTTP, como lo haría el navegador:

catálogo -> carrito -> datos de contacto (P06 error y corrección) ->
envío -> pago SIMULADO (Demo) -> pedido confirmado -> consulta pública.
"""
import json
import re

from odoo.tests import HttpCase, tagged


@tagged('post_install', '-at_install', 'cerveceria')
class TestFlujoWeb(HttpCase):

    def _csrf(self, html):
        return re.search(r'name="csrf_token"[^>]*value="([^"]+)"', html).group(1)

    def test_flujo_completo(self):
        lager = self.env.ref('cerveceria_ecommerce.product_lager').product_variant_id
        stout = self.env.ref('cerveceria_ecommerce.product_stout').product_variant_id

        # Catálogo con categorías y productos
        shop = self.url_open('/shop').text
        self.assertIn('Cervezas artesanales', shop)
        self.assertIn('Rubia del Guayas Lager', shop)

        # P01 / P04 por la ruta que usa la página
        self.make_jsonrpc_request('/shop/cart/update_json',
                                  {'product_id': lager.id, 'add_qty': 3})
        res = self.make_jsonrpc_request('/shop/cart/update_json',
                                        {'product_id': stout.id, 'add_qty': 9})
        self.assertEqual(res['quantity'], 5)        # ajustado al stock
        self.assertTrue(res['notification_info']['warning'])

        # P06: falta el correo -> error, el pedido no avanza
        page = self.url_open('/shop/address?address_type=billing').text
        datos = {
            'csrf_token': self._csrf(page),
            'address_type': 'billing',
            'use_delivery_as_billing': 'true',
            'name': 'Ana Pérez (ficticio)',
            'email': '',
            'phone': '0999999999',
            'street': 'Av. Ficticia 123',
            'city': 'Guayaquil',
            'country_id': str(self.env.ref('base.ec').id),
        }
        r = json.loads(self.url_open('/shop/address/submit', data=datos).text)
        self.assertIn('email', r.get('invalid_fields', []))

        # Datos completos -> se acepta
        datos['email'] = 'ana.perez@example.com'
        r = json.loads(self.url_open('/shop/address/submit', data=datos).text)
        self.assertNotIn('invalid_fields', r)

        order = self.env['sale.order'].search(
            [('website_id', '!=', False), ('partner_id.email', '=', 'ana.perez@example.com')],
            limit=1, order='id desc')
        self.assertEqual(len(order.order_line), 2)

        # Envío
        carrier = self.env.ref('cerveceria_ecommerce.carrier_retiro_planta')
        self.make_jsonrpc_request('/shop/set_delivery_method', {'dm_id': carrier.id})

        # Pago SIMULADO con el proveedor Demo
        provider = self.env.ref('payment.payment_provider_demo')
        method = self.env.ref('payment_demo.payment_method_demo')
        order.invalidate_recordset()
        tx = self.make_jsonrpc_request(f'/shop/payment/transaction/{order.id}', {
            'access_token': order._portal_ensure_token(),
            'provider_id': provider.id,
            'payment_method_id': method.id,
            'token_id': None,
            'amount': order.amount_total,
            'flow': 'direct',
            'tokenization_requested': False,
            'landing_route': '/shop/payment/validate',
        })
        self.make_jsonrpc_request('/payment/demo/simulate_payment', {
            'reference': tx['reference'],
            'payment_details': '4242',
            'simulated_state': 'done',
        })
        # La página /payment/status consulta este endpoint y procesa el pago
        self.make_jsonrpc_request('/payment/status/poll')
        self.url_open('/shop/payment/validate')
        order.invalidate_recordset()
        self.assertEqual(order.state, 'sale')
        self.assertTrue(order.pago_simulado)

        # RF-08: consulta pública con número + correo
        page = self.url_open('/consulta-pedido').text
        ok = self.url_open('/consulta-pedido', data={
            'csrf_token': self._csrf(page),
            'referencia': order.name.lower(),
            'email': 'ANA.PEREZ@example.com',
        }).text
        self.assertIn(order.name, ok)
        self.assertIn('SIMULADO', ok)
        # Correo equivocado -> no se muestra
        mal = self.url_open('/consulta-pedido', data={
            'csrf_token': self._csrf(page),
            'referencia': order.name,
            'email': 'otro@example.com',
        }).text
        self.assertIn('No se encontró un pedido', mal)
