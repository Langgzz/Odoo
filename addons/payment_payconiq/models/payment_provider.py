from odoo import fields, models

from odoo.addons.payment_payconiq import const


class PaymentProvider(models.Model):
    _inherit = "payment.provider"

    code = fields.Selection(
        selection_add=[("payconiq", "Payconiq")],
        ondelete={"payconiq": "set default"},
    )
    payconiq_payment_profile_ids = fields.One2many(
        comodel_name="payconiq.payment.profile",
        inverse_name="payment_provider_id",
        string="Payment Profile",
        required_if_provider="payconiq",
    )

    def _get_supported_currencies(self):
        """Override of `payment` to return the supported currencies."""
        supported_currencies = super()._get_supported_currencies()
        if self.code == "payconiq":
            supported_currencies = supported_currencies.filtered(
                lambda c: c.name in const.SUPPORTED_CURRENCIES,
            )
        return supported_currencies

    def _get_supported_countries(self):
        """Override of `payment` to return the supported countries."""
        supported_countries = super()._get_supported_countries()
        if self.code == "payconiq":
            supported_countries = supported_countries.filtered(
                lambda c: c.code in const.SUPPORTED_COUNTRIES,
            )
        return supported_countries

    def _get_maximum_amount(self):
        """Override of `payment` to return the maximum amount for Payconiq.

        Note: `self.ensure_one()`

        :return: The maximum amount or None.
        :rtype: float | None
        """
        maximum_amount = super()._get_maximum_amount()
        if self.code == "payconiq":
            return 9999999999.99
        return maximum_amount
