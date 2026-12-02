# -*- coding: utf-8 -*-
{
    'name': 'Cervecería - Tienda en línea y carrito (Unidad 2)',
    'version': '18.0.1.0.0',
    'summary': 'Catálogo, carrito de compras, checkout con pago SIMULADO, '
               'consulta de pedidos e indicadores para Mi Cervecería Nacional',
    'description': """
Módulo desarrollado por el grupo para la Tarea Integradora de la Unidad 2
(Sistemas de Información Avanzada - Universidad Agraria del Ecuador).

Extiende el ERP Odoo de la Unidad 1 con un canal de pedidos digitales B2C:

* Catálogo de 11 productos ficticios en 3 categorías, con precio y stock.
* Carrito (agregar, modificar, eliminar) con validaciones en el servidor.
* Checkout con proveedor de pago de prueba (Demo): el pago es SIMULADO.
* Consulta pública del pedido por número + correo (/consulta-pedido).
* Indicadores: pedidos por canal y ticket promedio.
""",
    'category': 'Website/eCommerce',
    'author': 'Grupo [N] - 6S[A/B] - Universidad Agraria del Ecuador',
    'license': 'LGPL-3',
    'depends': [
        'website_sale',
        'website_sale_stock',
        'payment_demo',
        'sale_management',
        'stock',
        'l10n_ec',
    ],
    'data': [
        'security/ir.model.access.csv',
        'data/product_public_category_data.xml',
        'data/product_data.xml',
        'data/product_tax_function.xml',
        'data/delivery_data.xml',
        'data/payment_provider_data.xml',
        'data/website_menu_data.xml',
        'data/ir_config_parameter_data.xml',
        'views/website_sale_templates.xml',
        'views/consulta_pedido_templates.xml',
        'views/sale_order_views.xml',
        'views/kpi_tienda_views.xml',
    ],
    'post_init_hook': 'post_init_hook',
    'installable': True,
    'application': False,
}
