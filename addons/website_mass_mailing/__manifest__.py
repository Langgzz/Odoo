# -*- coding: utf-8 -*-
# Part of Odoo. See LICENSE file for full copyright and licensing details.

{
    'name': 'Newsletter Subscribe Button',
    'summary': 'Attract visitors to subscribe to mailing lists',
    'description': """
This module brings a new building block with a mailing list widget to drop on any page of your website.
On a simple click, your visitors can subscribe to mailing lists managed in the Email Marketing app.
    """,
    'version': '1.0',
    'category': 'Website/Website',
    'depends': ['website', 'mass_mailing', 'google_recaptcha'],
    'data': [
        'security/ir.model.access.csv',
        'data/ir_model_data.xml',
        'views/snippets_templates.xml',
    ],
    'auto_install': ['website', 'mass_mailing'],
    'assets': {
        'web.assets_frontend': [
            'website_mass_mailing/static/src/scss/website_mass_mailing.scss',
            'website_mass_mailing/static/src/interactions/**/*',
            'website_mass_mailing/static/src/scss/website_mass_mailing_popup.scss',
            'website_mass_mailing/static/src/js/website_mass_mailing.js',
            'website_mass_mailing/static/src/xml/*.xml',
        ],
        'website.website_builder_assets': [
            'website_mass_mailing/static/src/js/mass_mailing_form_editor.js',
<<<<<<< cf849a18183cc15e7310d82d5d034b8a7b600c82
            'website_mass_mailing/static/src/website_builder/**/*',
            ('remove', 'website_mass_mailing/static/src/website_builder/**/*.inside.scss'),
        ],
        'website.assets_edit_frontend': [
            'website_mass_mailing/static/src/website_builder/mailing_list_subscribe_option.inside.scss',
||||||| de50d04a4db0df0b800ffcb516c2e933a35b50da
            'website_mass_mailing/static/src/scss/website_mass_mailing_edit_mode.scss',
            'website_mass_mailing/static/src/snippets/s_popup/options.js',
=======
            'website_mass_mailing/static/src/scss/website_mass_mailing_edit_mode.scss',
            'website_mass_mailing/static/src/snippets/s_popup/options.js',
            'website_mass_mailing/static/src/snippets/s_website_form/options.js',
>>>>>>> e6a67271b96faef516315778196157beb1316f78
        ],
        'web.assets_tests': [
            'website_mass_mailing/static/tests/tours/**/*',
        ],
        'web.assets_unit_tests': [
            'website_mass_mailing/static/tests/interactions/**/*',
        ],
        'web.assets_unit_tests_setup': [
            'website_mass_mailing/static/src/interactions/**/*',
        ],
    },
    'author': 'Odoo S.A.',
    'license': 'LGPL-3',
}
