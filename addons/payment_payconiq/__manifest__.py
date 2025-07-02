# Part of Odoo. See LICENSE file for full copyright and licensing details.
{
    "name": "Payment Provider: Payconiq",
    "version": "1.0",
    "category": "Accounting/Payment Providers",
    "sequence": 375,
    "summary": "A mobile payment solution using QR codes in Belgium and Luxembourg.",
    "description": " ",  # Non-empty string to avoid loading the README file.
    "depends": ["payment"],
    "data": [
        "views/payment_provider_views.xml",
        "data/payment_provider_data.xml",
        "security/ir.model.access.csv",
    ],
    "post_init_hook": "post_init_hook",
    "uninstall_hook": "uninstall_hook",
    "author": "Odoo S.A.",
    "license": "LGPL-3",
}
