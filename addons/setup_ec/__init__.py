def forzar_ecuador(env):
    """ Este código se ejecuta en el milisegundo 1, antes de la contabilidad """
    ecuador = env.ref('base.ec')
    company = env.ref('base.main_company')
    
    company.write({
        'country_id': ecuador.id,
        'name': 'Mi Cervecería Nacional',  # Empresa ficticia del caso de estudio
    })