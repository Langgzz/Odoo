import { registry } from "@web/core/registry";

registry.category("web_tour.tours").add("passkeys_portal_delete", {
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
            content: "Click delete",
            trigger: 'a[name="delete"]',
            run: "click",
        }, {
            content: "Check that we have to enter enhanced security mode",
            trigger: "form strong:contains(Please enter your password to confirm you own this account)",
        }, {
            content: "Input password",
            trigger: "form input[name=password]",
            run: "edit passkey_portal",
        }, {
            content: "Confirm",
            trigger: ".modal-footer button:contains(Confirm Password)",
            run: "click",
            expectUnloadPage: true,
        }, {
            content: "Ensure there are no more passkeys",
            trigger: 'button:contains("Add Passkey")',
            run: () => {
                const amount = document.querySelectorAll(".o_passkey_dropdown_btn").length;
                if (amount != 0) {
                    throw Error("Amount of Passkeys must be 0");
                }
            },
        },
    ],
});
