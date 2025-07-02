from odoo import api, models
from odoo.exceptions import ValidationError

from odoo.addons.payment_payconiq import const


class AccountJournal(models.Model):
    _inherit = "account.journal"

    @api.constrains("currency_id")
    def _check_currency(self):
        for record in self:
            # Case 1: The journal has a specific currency set, and it's supported
            if (
                record.currency_id
                and record.currency_id.name
                in const.SUPPORTED_CURRENCIES
            ):
                return

            # Case 2: The journal has no specific currency, and the company currency is supported
            if (
                not record.currency_id
                and record.company_id.currency_id.name
                in const.SUPPORTED_CURRENCIES
            ):
                return

            # Case 3: Check if the journal is linked to a Payconiq payment method
            payment_method_ids = record.env["pos.payment.method"].search(
                [
                    ("journal_id", "=", record.id),
                    ("use_payment_terminal", "=", "payconiq"),
                    ("payment_method_type", "=", "instant_qr"),
                ],
            )
            if payment_method_ids:
                raise ValidationError(
                    self.env._(
                        "The journal '%(journal)s' is linked to a Payconiq payment method, which only supports the following currencies: %(currencies)s.\n"
                        "Please assign a supported currency to the journal or update the payment method to remove Payconiq.",
                    )
                    % {
                        "journal": record.name,
                        "currencies": ", ".join(
                            const.SUPPORTED_CURRENCIES,
                        ),
                    },
                )
