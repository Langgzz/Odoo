import { models } from "@web/../tests/web_test_helpers";
import { patch } from "@web/core/utils/patch";
import { hootPosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

export class PaymentProvider extends models.ServerModel {
    _name = "payment.provider";

    _load_pos_data_fields() {
        return [];
    }

    _records = [
        {
            id: 1,
            code: "payconiq",
            name: "Payconiq",
            is_published: true,
            journal_id: 1,
            payconiq_payment_profile_ids: [1, 2],
            state: "enabled",
            support_refund: "none",
            support_tokenization: false,
        },
    ];
}

patch(hootPosModels, [...hootPosModels, PaymentProvider]);
