# Part of Odoo. See LICENSE file for full copyright and licensing details.

from odoo import Command
from odoo.tests import tagged

from odoo.addons.payment.tests.http_common import PaymentHttpCommon
from odoo.addons.payment_paypal.tests.common import PaypalCommon
from odoo.addons.website_sale.tests.common import WebsiteSaleCommon


@tagged('post_install', '-at_install')
class PaypalMobileUITest(PaypalCommon, PaymentHttpCommon, WebsiteSaleCommon):
    browser_size = '375x667'
    touch_enabled = True
    allow_inherited_tests_method = True

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.user_admin = cls.env.ref('base.user_admin')
        cls.user_admin.write(cls.dummy_partner_address_values)

    def test_available_paypal_button(self):
        product = self.env['product.product'].create({'name': "$5", 'list_price': 5.0})
        self.env['sale.order'].create({
            'partner_id': self.user_admin.partner_id.id,
            'order_line': [Command.create({'product_id': product.id})],
            'website_id': self.env['website'].get_current_website().id,
        })

        self.start_tour('/shop/payment', 'test_paypal_mobile_available_button', login='admin')
