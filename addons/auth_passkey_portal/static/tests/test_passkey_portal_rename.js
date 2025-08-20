import { registry } from "@web/core/registry";

registry.category("web_tour.tours").add("passkeys_portal_rename", {
    url: "/my/security",
    steps: () => [
        {
            content: "Ensure there is one passkey",
            trigger: 'button:contains("Add Passkey")',
            run: () => {
                const amount = document.querySelectorAll(".o_passkey_dropdown_btn").length;
                if (amount != 1) {
                    throw Error("Amount of Passkeys must be 1");
                }
            },
        }, {
            content: "Open dropdown",
            trigger: ".o_passkey_dropdown_btn",
            run: "click",
        }, {
            content: "Click rename",
            trigger: 'a[name="rename"]',
            run: "click",
        }, {
            content: "Input passkey name",
            trigger: 'input[name="keyname"]',
            run: "edit edited_key",
        }, {
            content: "Confirm the rename",
            trigger: ".modal-content button:contains(Rename)",
            run: "click",
            expectUnloadPage: true,
        }, {
            content: "Ensure the rename occurred",
            trigger: ".o_passkey_name:contains(edited_key)",
        },
    ],
});
