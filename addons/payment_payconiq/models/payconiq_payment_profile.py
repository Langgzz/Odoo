from odoo import fields, models


class PayconiqPaymentProfile(models.Model):
    _name = "payconiq.payment.profile"
    _description = "Payconiq Profiles"

    name = fields.Char("Name")
    api_key = fields.Char("API Key", required=True)
    payment_profile_id = fields.Char("Payment Profile ID", required=True)
    payment_provider_id = fields.Many2one(
        comodel_name="payment.provider",
        string="Payment Provider",
        index=True,
    )
