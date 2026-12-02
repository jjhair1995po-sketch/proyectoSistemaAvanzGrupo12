{
    'name': 'Fuerza Ecuador',
    'summary': 'Configura Ecuador como país de la empresa antes de instalar la contabilidad',
    'version': '18.0.1.0.0',
    'author': 'Grupo [N] - Universidad Agraria del Ecuador',
    'license': 'LGPL-3',
    'depends': ['base'],  # Al depender SOLO de base, Odoo lo instala primero que todo
    'post_init_hook': 'forzar_ecuador',
    'installable': True,
}
