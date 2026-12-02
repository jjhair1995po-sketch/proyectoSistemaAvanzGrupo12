# -*- coding: utf-8 -*-
"""Consulta pública de pedidos (RF-08).

Privacidad: el pedido solo se muestra si coinciden el número de pedido Y el
correo del cliente. Se muestra únicamente el primer nombre del cliente; no se
exponen dirección, teléfono ni datos de pago.
"""
from odoo import http
from odoo.http import request


class ConsultaPedido(http.Controller):

    @http.route('/consulta-pedido', type='http', auth='public', website=True,
                methods=['GET', 'POST'], sitemap=False)
    def consulta_pedido(self, referencia='', email='', **kw):
        referencia = (referencia or '').strip().upper()
        email = (email or '').strip().lower()
        values = {'referencia': referencia, 'email': email}

        if request.httprequest.method == 'POST':
            if not referencia or not email:
                values['error'] = 'Ingrese el número de pedido y el correo electrónico.'
            else:
                order = request.env['sale.order'].sudo().search([
                    ('name', '=', referencia),
                    ('website_id', '!=', False),
                ], limit=1)
                if order and (order.partner_id.email or '').strip().lower() == email:
                    values['order'] = order
                    values['cliente'] = (order.partner_id.name or '').split(' ')[0]
                else:
                    # Mensaje genérico: no revela si el número existe.
                    values['error'] = ('No se encontró un pedido con esos datos. '
                                       'Verifique el número y el correo.')
        return request.render('cerveceria_ecommerce.consulta_pedido', values)
