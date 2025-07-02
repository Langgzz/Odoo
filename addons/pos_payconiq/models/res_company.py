from odoo import api, models
from odoo.exceptions import ValidationError

from odoo.addons.payment_payconiq import const


class ResCompany(models.Model):
    _inherit = "res.company"

    @api.constrains("currency_id")
    def _check_currency(self):
        for record in self:
            # Case 1: The company currency is supported by Payconiq
            if record.currency_id.name in const.SUPPORTED_CURRENCIES:
                return

            # Case 2: The company currency is not supported, check if any journal is linked to Payconiq
            payment_method_ids = record.env["pos.payment.method"].search(
                [
                    ("journal_id.currency_id", "=", False),
                    ("use_payment_terminal", "=", "payconiq"),
                    ("payment_method_type", "=", "instant_qr"),
                ],
            )
            if payment_method_ids:
                raise ValidationError(
                    record.env._(
                        "This company has a journal using the default currency of the company, "
                        "and it's linked to a Payconiq payment method, which only supports the following currencies: %s.\n"
                        "Please either set a supported currency on the journal or remove Payconiq from the associated payment method.",
                    )
                    % ", ".join(const.SUPPORTED_CURRENCIES),
                )
