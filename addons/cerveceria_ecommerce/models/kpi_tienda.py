# -*- coding: utf-8 -*-
"""Vista SQL de indicadores (sección 9 del informe: BI).

Cada fila es un pedido confirmado. Agrupando por canal se obtiene:
* Pedidos por canal  = conteo de pedidos (campo ``num_pedidos``, suma).
* Ticket promedio    = importe total / número de pedidos (campo
  ``ticket_promedio``, promedio).
"""
from odoo import fields, models, tools


class KpiTienda(models.Model):
    _name = 'cerveceria.kpi.tienda'
    _description = 'Indicadores de pedidos por canal'
    _auto = False
    _order = 'fecha desc'

    order_id = fields.Many2one('sale.order', string='Pedido', readonly=True)
    fecha = fields.Date(readonly=True)
    canal = fields.Selection(
        [('tienda', 'Tienda en línea'), ('interno', 'Venta interna (ERP)')],
        readonly=True)
    company_id = fields.Many2one('res.company', string='Empresa', readonly=True)
    num_pedidos = fields.Integer(string='N.º pedidos', readonly=True, aggregator='sum')
    importe_total = fields.Float(string='Importe total', readonly=True, aggregator='sum')
    ticket_promedio = fields.Float(string='Ticket promedio', readonly=True, aggregator='avg')

    def init(self):
        tools.drop_view_if_exists(self.env.cr, self._table)
        self.env.cr.execute(f"""
            CREATE OR REPLACE VIEW {self._table} AS (
                SELECT so.id                                   AS id,
                       so.id                                   AS order_id,
                       so.date_order::date                     AS fecha,
                       CASE WHEN so.website_id IS NOT NULL
                            THEN 'tienda' ELSE 'interno' END   AS canal,
                       so.company_id                           AS company_id,
                       1                                       AS num_pedidos,
                       so.amount_total                         AS importe_total,
                       so.amount_total                         AS ticket_promedio
                  FROM sale_order so
                 WHERE so.state = 'sale'
            )
        """)
