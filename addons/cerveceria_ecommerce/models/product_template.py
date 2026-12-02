# -*- coding: utf-8 -*-
import logging

from odoo import api, models

_logger = logging.getLogger(__name__)


class ProductTemplate(models.Model):
    _inherit = 'product.template'

    @api.model
    def _cerveceria_asignar_iva(self):
        """Aplica el impuesto de venta por defecto de la empresa (IVA 15 % de
        l10n_ec) a los productos del catálogo que aún no tienen impuesto.

        Se llama desde data/product_tax_function.xml, es decir, al instalar y
        cada vez que se actualiza el módulo (-u cerveceria_ecommerce).
        """
        tax = self.env.company.account_sale_tax_id
        productos = self.search([('default_code', '=like', 'CNV-%'), ('taxes_id', '=', False)])
        if not tax:
            _logger.warning('cerveceria_ecommerce: la empresa aún no tiene IVA de venta '
                            'por defecto. Actualice el módulo después de cargar l10n_ec.')
            return
        productos.write({'taxes_id': [(6, 0, tax.ids)]})
