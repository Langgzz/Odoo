import { models } from "@web/../tests/web_test_helpers";
import { patch } from "@web/core/utils/patch";
import { hootPosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";

export class PayconiqPaymentProfile extends models.ServerModel {
    _name = "payconiq.payment.profile";

    _load_pos_data_fields() {
        return [];
    }

    _records = [
        {
            id: 1,
            api_key: "apikey-payconiq-display",
            name: "Display Profile",
            payment_profile_id: "display-profile-id",
            payment_provider_id: 1,
        },
        {
            id: 2,
            api_key: "apikey-payconiq-sticker",
            name: "Sticker Profile",
            payment_profile_id: "sticker-profile-id",
            payment_provider_id: 1,
        },
    ];
}

patch(hootPosModels, [...hootPosModels, PayconiqPaymentProfile]);
