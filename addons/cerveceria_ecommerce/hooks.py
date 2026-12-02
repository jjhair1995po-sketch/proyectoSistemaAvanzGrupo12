# -*- coding: utf-8 -*-
"""Carga inicial del stock (ficticio) de los productos del catálogo."""
import logging

_logger = logging.getLogger(__name__)

# Stock inicial (ficticio) por producto. Hay valores bajos a propósito para
# demostrar la validación de stock (P04) y un producto agotado.
STOCK_INICIAL = {
    'product_lager': 120,
    'product_ipa': 80,
    'product_stout': 5,        # stock bajo -> demo de error controlado (P04)
    'product_wheat': 60,
    'product_amber': 40,
    'product_pilsner': 0,      # agotado -> el catálogo lo muestra "Agotado"
    'product_sixpack': 30,
    'product_degustacion': 15,
    'product_caja': 10,
    'product_vaso': 50,
    'product_destapador': 100,
}


def post_init_hook(env):
    _cargar_stock(env)
    # El IVA se asigna en data/product_tax_function.xml (se ejecuta también al
    # actualizar el módulo), porque el plan de cuentas de l10n_ec puede cargarse
    # después de este hook.


def _cargar_stock(env):
    warehouse = env['stock.warehouse'].search(
        [('company_id', '=', env.company.id)], limit=1)
    if not warehouse:
        _logger.warning('cerveceria_ecommerce: no hay almacén; no se carga stock.')
        return
    Quant = env['stock.quant'].with_context(inventory_mode=True)
    for xmlid, qty in STOCK_INICIAL.items():
        if not qty:
            continue
        product = env.ref(f'cerveceria_ecommerce.{xmlid}').product_variant_id
        Quant.create({
            'product_id': product.id,
            'location_id': warehouse.lot_stock_id.id,
            'inventory_quantity': qty,
        }).action_apply_inventory()
