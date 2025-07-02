import requests

from odoo import api, fields, models, tools
from odoo.exceptions import (
    AccessDenied,
    AccessError,
    MissingError,
    UserError,
    ValidationError,
)

from odoo.addons.payment_payconiq import const
from odoo.addons.payment_payconiq.utils.payconiq_errors import (
    check_payconiq_http_status,
)


class PosPaymentMethod(models.Model):
    _inherit = "pos.payment.method"

    payconiq_payment_profile_id = fields.Many2one(
        comodel_name="payconiq.payment.profile",
        string="Payconiq Payment Profile",
    )

    def _get_payment_terminal_selection(self):
        return super()._get_payment_terminal_selection() + [("payconiq", "Payconiq")]

    @api.onchange("use_payment_terminal")
    def _onchange_use_payment_terminal(self):
        super()._onchange_use_payment_terminal()
        if self.use_payment_terminal == "payconiq":
            self.payment_method_type = "instant_qr"

    @api.constrains("use_payment_terminal", "journal_id", "company_id")
    def _check_use_payment_terminal(self):
        for record in self:
            if record.use_payment_terminal == "payconiq":
                # Case 1: The journal has a specific currency set, and it's supported
                if (
                    record.journal_id.currency_id.name
                    and record.journal_id.currency_id.name
                    in const.SUPPORTED_CURRENCIES
                ):
                    return

                # Case 2: The journal has no specific currency, and the company currency is supported
                if (
                    not record.journal_id.currency_id.name
                    and record.company_id.currency_id.name
                    in const.SUPPORTED_CURRENCIES
                ):
                    return

                # Not supported currency
                raise ValidationError(
                    record.env._(
                        "Payconiq only supports the following currencies: %s.\n"
                        "Please make sure the journal uses one of them.",
                    )
                    % ", ".join(const.SUPPORTED_CURRENCIES),
                )

    def _compute_instant_qr_sticker_url_payload(self):
        for record in self:
            if record.use_payment_terminal != "payconiq":
                continue

            base = f"https://qrcodegenerator.api.preprod.bancontact.net/qrcode?f=PNG&s={record.instant_qr_sticker_size}&c="
            ppid = record.payconiq_payment_profile_id.payment_profile_id
            payload = f"https://payconiq.com/l/1/{ppid}/pm{record.id}"
            record.instant_qr_sticker_url = f"{base}{payload}"

    # ================================ #
    #     Payconiq Payment Methods     #
    # ================================ #
    def create_payconiq_payment(self, **kwargs):
        # ----- TEST MODE -----
        if tools.config["test_enable"]:
            payload = {
                "uuid": kwargs.get("paymentUuid", ""),
                "payconiq_id": kwargs.get("paymentUuid", ""),
                "qr_code": "https://example.com/test_qr_code.png",
            }
            self.env["pos.payment.payconiq"].create(payload)
            return payload

        # ----- PRODUCTION MODE -----
        headers = {
            "Authorization": f"Bearer {self.payconiq_payment_profile_id.api_key}",
            "Content-Type": "application/json",
        }

        if kwargs.get("is_sticker"):
            url, payload = self.get_payload_sticker_payment(**kwargs)
        else:
            url, payload = self.get_payload_create_display_payment(**kwargs)
        response = requests.post(url, json=payload, headers=headers)

        errors = {
            400: (
                "Invalid request to Payconiq. Please check the payment details.",
                MissingError,
            ),
            401: (
                "Authentication with Payconiq failed. Please verify your API key.",
                AccessDenied,
            ),
            403: (
                "Access denied. Please check your Payconiq API permissions.",
                AccessDenied,
            ),
            404: (
                "Merchant profile not found on Payconiq. Please check your Payment Profile ID.",
                UserError,
            ),
            422: (
                "Unable to process payment. Please verify your configuration or try again later.",
                ValidationError,
            ),
            429: (
                "Rate limit reached with Payconiq. Please wait and try again.",
                AccessDenied,
            ),
            500: (
                "Payconiq is currently unavailable. Please try again later.",
                AccessError,
            ),
            503: (
                "Payconiq is currently unavailable. Please try again later.",
                AccessError,
            ),
        }
        check_payconiq_http_status(response, errors)

        result = response.json()

        payload = {
            "uuid": kwargs.get("paymentUuid", ""),
            "payconiq_id": result["paymentId"],
            "qr_code": result.get("_links", {}).get("qrcode", {}).get("href", ""),
        }

        self.env["pos.payment.payconiq"].create(payload)
        return payload

    def get_callback_url(self):
        """
        Get the callback URL for Payconiq payments.
        This URL is used by Payconiq to send payment status updates.
        """
        base_url = self.get_base_url()
        return f"{base_url}/webhook/payconiq"

    def get_payload_create_display_payment(self, **kwargs):
        """
        Prepare the payload for creating a Payconiq payment for a on display QR code.
        https://docs.payconiq.be/apis/merchant-payment.openapi/merchant-endpoints/create

        Field notes:
            - `amount`: Payconiq expects the amount in cents (integer), so we multiply the float by 100.
            - `callbackUrl`: Endpoint that receives Payconiq's payment status updates.
        """
        callback_url = self.get_callback_url()
        return [
            f"{const.API_URL}/v3/payments",
            {
                "amount": round(kwargs.get("amount", 0.0) * 100),
                "currency": kwargs.get("currency", "EUR"),
                "description": kwargs.get("description", "")[:140],
                "identifyCallbackUrl": callback_url,
                "callbackUrl": callback_url,
            },
        ]

    def get_payload_sticker_payment(self, **kwargs):
        """
        Prepare the payload for creating a Payconiq payment for a static QR (sticker)
        https://docs.payconiq.be/apis/merchant-payment.openapi/merchant-endpoints/create_static_qr_payment

        Field notes:
            - `amount`: Payconiq expects the amount in cents (integer), so we multiply the float by 100.
            - `posId`: We use the payment method ID here instead of the POS config ID
            because each Payconiq sticker is tied to a unique Payconiq POS entity.
            By creating one payment method per sticker, we can support multiple stickers
            under the same POS config.
            - `shopId`: Based on the POS config ID, representing the shop as defined in Odoo.
            - `shopName`: Human-readable name of the POS, shown to the customer.
            - `callbackUrl`: Endpoint that receives Payconiq's payment status updates.
        """
        callback_url = self.get_callback_url()
        return [
            f"{const.API_URL}/v3/payments/pos",
            {
                "amount": round(kwargs.get("amount", 0.0) * 100),
                "currency": kwargs.get("currency", "EUR"),
                "description": kwargs.get("description", "")[:140],
                "posId": ("PM" + str(kwargs.get("paymentMethodId", "")))[:36],
                "shopId": ("POS" + str(kwargs.get("posId", "")))[:36],
                "shopName": kwargs.get("shopName", "")[:36],
                "identifyCallbackUrl": callback_url,
                "callbackUrl": callback_url,
            },
        ]

    def cancel_payconiq_payment(self, **kwargs):
        # ----- TEST MODE -----
        if tools.config["test_enable"]:
            return True

        # ----- PRODUCTION MODE -----
        headers = {
            "Authorization": f"Bearer {self.payconiq_payment_profile_id.api_key}",
            "Content-Type": "application/json",
        }

        response = requests.delete(
            f"{const.API_URL}/v3/payments/{kwargs.get('payconiq_id', '')}",
            headers=headers,
        )

        errors = {
            401: (
                "Authentication with Payconiq failed. Please verify your API key.",
                AccessDenied,
                {"blokingError": False},
            ),
            403: (
                "Access denied. You may not have permission to cancel this Payconiq payment.",
                AccessDenied,
                {"blokingError": False},
            ),
            404: (
                "Payment not found on Payconiq. Please check the payment ID.",
                UserError,
                {"blokingError": False},
            ),
            422: (
                "Unable to cancel payment. The payment may not be in a cancellable state.",
                ValidationError,
            ),
            429: (
                "Rate limit reached with Payconiq. Please wait and try again.",
                AccessDenied,
                {"blokingError": False},
            ),
            500: (
                "Technical error from Payconiq. Please try again later.",
                AccessError,
                {"blokingError": False},
            ),
            503: (
                "Payconiq service is currently unavailable. Please try again later.",
                AccessError,
                {"blokingError": False},
            ),
        }
        check_payconiq_http_status(response, errors)

        return True
