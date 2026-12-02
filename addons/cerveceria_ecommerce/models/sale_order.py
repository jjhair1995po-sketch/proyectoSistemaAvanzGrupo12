# -*- coding: utf-8 -*-
"""Reglas comerciales del carrito, validadas en el servidor.

Controles propios del grupo (además de los que Odoo ya trae):

1. Cantidad máxima por producto en un pedido web (parámetro configurable
   ``cerveceria_ecommerce.max_unidades``; por defecto 24). Evita pedidos
   desproporcionados o errores de digitación.
2. Restricción (constraint) en la línea de pedido: una línea de un pedido web
   nunca puede quedar con cantidad <= 0 ni sobre el máximo, aunque alguien
   intente escribirla directamente por RPC/API saltándose la página.
3. Trazabilidad del pago: campo ``pago_simulado`` que indica que el pedido se
   pagó con el proveedor de pruebas (Demo), es decir, sin cobro real.

El control de stock (no vender más de lo disponible) lo hace el módulo
estándar ``website_sale_stock`` en el servidor, tanto al modificar el
carrito como antes de pasar al pago.
"""
from odoo import _, api, fields, models
from odoo.exceptions import ValidationError

PARAM_MAX = 'cerveceria_ecommerce.max_unidades'
MAX_POR_DEFECTO = 24


def _max_unidades(env):
    valor = env['ir.config_parameter'].sudo().get_param(PARAM_MAX, MAX_POR_DEFECTO)
    try:
        return max(int(valor), 1)
    except (TypeError, ValueError):
        return MAX_POR_DEFECTO


class SaleOrder(models.Model):
    _inherit = 'sale.order'

    pago_simulado = fields.Boolean(
        string='Pago simulado',
        compute='_compute_pago_simulado',
        help='Verdadero si el pedido se pagó con el proveedor de pruebas (Demo). '
             'Una confirmación de pedido NO acredita un pago bancario real.',
    )

    @api.depends('transaction_ids.provider_id.code')
    def _compute_pago_simulado(self):
        for order in self:
            order.pago_simulado = any(
                tx.provider_id.code == 'demo' for tx in order.transaction_ids)

    def _verify_updated_quantity(self, order_line, product_id, new_qty, **kwargs):
        """Se ejecuta cada vez que el cliente agrega o cambia una cantidad."""
        qty, warning = super()._verify_updated_quantity(
            order_line, product_id, new_qty, **kwargs)
        limite = _max_unidades(self.env)
        if qty > limite:
            qty = limite
            warning = _(
                'Puede pedir como máximo %(max)s unidades de cada producto por pedido. '
                'La cantidad se ajustó a %(max)s.', max=limite)
            if order_line:
                order_line.shop_warning = warning
            else:
                self.shop_warning = warning
        return qty, warning


class SaleOrderLine(models.Model):
    _inherit = 'sale.order.line'

    @api.constrains('product_uom_qty')
    def _check_cantidad_tienda(self):
        limite = _max_unidades(self.env)
        for line in self:
            if (not line.order_id.website_id or line.display_type
                    or line.is_delivery or line.state == 'cancel'):
                continue
            if line.product_uom_qty <= 0:
                raise ValidationError(_(
                    'La cantidad de "%(p)s" debe ser mayor que cero.',
                    p=line.product_id.display_name))
            if line.product_uom_qty > limite:
                raise ValidationError(_(
                    'No se permiten más de %(max)s unidades de "%(p)s" por pedido.',
                    max=limite, p=line.product_id.display_name))
