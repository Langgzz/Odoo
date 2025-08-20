import { patch } from "@web/core/utils/patch";
import { PosPaymentMethod } from "@point_of_sale/../tests/unit/data/pos_payment_method.data";
import { ORM } from "@web/core/orm_service";
import { ErrorWithObjectBody } from "../utils/error";

patch(PosPaymentMethod.prototype, {
    _load_pos_data_fields() {
        return [
            ...super._load_pos_data_fields(),
            "instant_qr_sticker_size",
            "instant_qr_usage",
            "payconiq_payment_profile_id",
        ];
    },
});
PosPaymentMethod._records.push(
    {
        id: 4,
        name: "Payconiq Display",
        instant_qr_sticker_size: "S",
        instant_qr_usage: "display",
        is_cash_count: false,
        is_online_payment: false,
        use_payment_terminal: "payconiq",
        payment_method_type: "instant_qr",
        payconiq_payment_profile_id: 1,
        split_transactions: false,
        type: "bank",
        image: false,
        sequence: 3,
        default_qr: false,
    },
    {
        id: 5,
        name: "Payconiq Sticker 1",
        instant_qr_sticker_size: "M",
        instant_qr_usage: "sticker",
        is_cash_count: false,
        is_online_payment: false,
        use_payment_terminal: "payconiq",
        payment_method_type: "instant_qr",
        payconiq_payment_profile_id: 2,
        split_transactions: false,
        type: "bank",
        image: false,
        sequence: 4,
        default_qr: false,
    },
    {
        id: 6,
        name: "Payconiq Sticker 2",
        instant_qr_sticker_size: "L",
        instant_qr_usage: "sticker",
        is_cash_count: false,
        is_online_payment: false,
        use_payment_terminal: "payconiq",
        payment_method_type: "instant_qr",
        payconiq_payment_profile_id: 2,
        split_transactions: false,
        type: "bank",
        image: false,
        sequence: 5,
        default_qr: false,
    }
);

patch(ORM.prototype, {
    call(model, method, args = [], kwargs = {}) {
        if (model === "pos.payment.method") {
            // --- Create Payconiq Payment ---
            if (method === "create_payconiq_payment") {
                if (kwargs.amount <= 0) {
                    throw new Error("Failed to create payment");
                }
                return Promise.resolve({
                    uuid: kwargs.paymentUuid,
                    payconiq_id: "azertyuiop",
                    qr_code: "https://example.com/qrcode/azertyuiop",
                });
            }

            // --- Cancel Payconiq Payment ---
            if (method === "cancel_payconiq_payment") {
                // Failed and does not block UI flow
                if (kwargs.payconiq_id === "failed-ui-flow") {
                    const context = { blokingError: true };
                    const message = "Failed to cancel payment";
                    throw new ErrorWithObjectBody(message, {
                        message: `${message}__${JSON.stringify(context)}__`,
                    });
                }

                // Failed and prevents further UI flows
                else if (kwargs.payconiq_id === "failed") {
                    const message = "Failed to cancel payment";
                    throw new ErrorWithObjectBody(message, { message });
                }
                return Promise.resolve(true);
            }
        }

        return super.call(model, method, args, kwargs);
    },
});
