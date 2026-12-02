FROM odoo:18.0

USER root

# xlsxwriter: requerido por report_xlsx (reportes financieros en Excel)
# odoo-test-helper: requerido para ejecutar las pruebas automáticas (date_range de OCA)
RUN pip3 install --no-cache-dir xlsxwriter odoo-test-helper --break-system-packages

USER odoo
