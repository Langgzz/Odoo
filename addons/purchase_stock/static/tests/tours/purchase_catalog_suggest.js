import { registry } from "@web/core/registry";
import {
    goToCatalogFromPO,
    goToPOFromCatalog,
    toggleSuggest,
    setSuggestParameters,
    checkKanbanRecordQty,
    checkKanbanRecordHighlight,
} from "./tour_helper";
import { selectPOVendor, selectPOWarehouse } from "@purchase/../tests/tours/tour_helper";
import { freezeDateTime } from "@stock/../tests/tours/tour_helper";

/**
 * Checks that the Suggest UI in the search panel works well
 * (estimated price, warehouse logic, toggling, saving defaults)
 */
registry.category("web_tour.tours").add("test_purchase_catalog_suggest_search", {
    steps: () => [
        ...freezeDateTime("2021-01-14 09:12:15"), // Same date as python @freeze decorator
        { trigger: ".o_purchase_order" },
        {
            content: "Create a New PO",
            trigger: ".o_list_button_add",
            run: "click",
        },
        ...selectPOVendor("Julia Agrolait"),
        ...goToCatalogFromPO(),
        toggleSuggest(),
        { trigger: 'div[name="search-suggest-toggle"] input:not(:checked)' },
        {
            content: "Check suggest fields hidden when suggest is off",
            trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view",
            run() {
                const selectors = [
                    ".o_TimePeriodSelectionField",
                    "input.o_PurchaseSuggestInput",
                    ".o_purchase_suggest_footer",
                ];
                const stillVisible = selectors.some((sel) => {
                    const el = document.querySelector(sel);
                    return el && el.offsetParent !== null;
                });
                if (stillVisible) {
                    throw new Error("Toggle did not hide elements");
                }
            },
        },
        ...goToPOFromCatalog(),
        ...goToCatalogFromPO(),
        { trigger: 'div[name="search-suggest-toggle"] input:not(:checked)' },
        toggleSuggest(),
        { trigger: 'div[name="search-suggest-toggle"] input:checked' },
        ...setSuggestParameters({ basedOn: "Last 3 months", nbDays: 90, factor: 100, wait: 1000 }),
        {
            trigger: "span[name='suggest_total']",
            run() {
                const total = parseFloat(this.anchor.textContent.replace(/[^0-9.-]/g, ""));
                if (total !== 0) {
                    throw new Error(`Expected suggest_total = 0, got ${total} (wrong warehouse)`);
                }
            },
        },
        ...goToPOFromCatalog(),
        ...selectPOWarehouse("Base Warehouse: Receipts"), // Still the same PO, no need to reset vendor
        ...goToCatalogFromPO(),
        { trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view" },
        { trigger: 'div[name="search-suggest-toggle"] input:checked' },
        ...setSuggestParameters({ basedOn: "Last 7 days", nbDays: 28, factor: 50, wait: 1000 }),
        {
            content: "Check the expected total suggest price match expectations",
            trigger: "span[name='suggest_total']",
            run() {
                const total = parseFloat(this.anchor.textContent.replace(/[^0-9.-]/g, ""));
                if (total !== 480) {
                    throw new Error(`Expected suggest_total = 480, got ${total}`);
                }
            },
        }, // Suggest total should be 12 units/week * 4 weeks * 20$/ unit * 50% = 480$
        {
            content: "Add all suggestion to the PO",
            trigger: 'button[name="suggest_add_all"]',
            run: "click",
        }, // Should save suggest params when "ADD ALL"
        ...goToPOFromCatalog(),
        {
            content: "Check suggest_test was added to PO",
            trigger: "div.o_field_product_label_section_and_note_cell span",
            run() {
                const first_prod = this.anchor.textContent.trim();
                if (!first_prod.includes("suggest_test")) {
                    throw new Error("Expected product to be added to PO");
                }
            },
        },
        {
            content: "Create a New PO",
            trigger: ".o_form_button_create",
            run: "click",
        },
        { trigger: ".o_form_view.o_purchase_order" },
        ...selectPOVendor("Julia Agrolait"),
        ...selectPOWarehouse("Base Warehouse: Receipts"),
        ...goToCatalogFromPO(),
        {
            content: "Check number days saved",
            trigger: "input.o_PurchaseSuggestInput:eq(0)",
            run() {
                const value = parseInt(this.anchor.value);
                if (value !== 28) {
                    throw new Error(`Expected days to be saved to 28 got ${value}`);
                }
            },
        },
        {
            content: "Check percent factor saved",
            trigger: "input.o_PurchaseSuggestInput:eq(1)",
            run() {
                const value = parseInt(this.anchor.value);
                if (value !== 50) {
                    throw new Error(`Expected percent factor to be saved to 50% got ${value}%`);
                }
            },
        },
        {
            content: "Check based on saved",
            trigger: ".o_TimePeriodSelectionField",
            run() {
                const input = this.anchor.querySelector(".o_select_menu_toggler");
                if (input.value !== "Last 7 days") {
                    throw new Error(`Expected based on to be "Last 7 days" got ${input.value}`);
                }
            },
        },
        ...setSuggestParameters({ basedOn: "Forecasted", wait: 1000 }), // Keeping factor 50%
        {
            content: "Check the expected total suggest price match expectations",
            trigger: "span[name='suggest_total']",
            run() {
                const total = parseFloat(this.anchor.textContent.replace(/[^0-9.-]/g, ""));
                if (total !== 1000) {
                    throw new Error(`Expected suggest_total = 1000, got ${total}`);
                }
            },
        }, // Suggest total should be -100 units forcasted * 50% * 20 = 1000$
        {
            content: "Go back to the dashboard",
            trigger: ".o_menu_brand",
            run: "click",
            pause: true,
        },
    ],
});

/**
 * Checks that the Suggest UI and the Kanban record interactions
 * (monthly demand, suggest_qtys, ADD suggested qtys) work as intended
 */
registry.category("web_tour.tours").add("test_purchase_catalog_suggest_record", {
    steps: () => [
        ...freezeDateTime("2021-01-14 09:12:15"),
        { trigger: ".o_purchase_order" },
        {
            content: "Create a New PO",
            trigger: ".o_list_button_add",
            run: "click",
        },
        ...selectPOVendor("Julia Agrolait"),
        ...goToCatalogFromPO(),
        {
            content: "Check Monthly demand is not rendered",
            trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view",
            run() {
                const el = document.querySelector('[name="o_kanban_monthly_demand"]');
                if (el) {
                    throw new Error("Monthly Demand should not be present.");
                }
            },
        },
        {
            content: "Check Suggested qty is not rendered",
            trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view",
            run() {
                const el = document.querySelector('[name="o_kanban_purchase_suggest"]');
                if (el) {
                    throw new Error("Suggested qty should not be present.");
                }
            },
        },
        ...goToPOFromCatalog(),
        ...selectPOWarehouse("Base Warehouse: Receipts"),
        ...goToCatalogFromPO(),

        ...setSuggestParameters({ basedOn: "Last 7 days", nbDays: 28, factor: 50, wait: 1000 }),
        checkKanbanRecordQty("monthly_demand", "suggest_test", 52), // ceil(12 * 30/ 7)
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 24), // 12 * 4 * 50%

        ...setSuggestParameters({ basedOn: "Last 30 days", wait: 1000 }),
        checkKanbanRecordQty("monthly_demand", "suggest_test", 24), // (2 order of 12 in last month)
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 12), // 24 * 1 (28 days ~= 1 month) * 50% = 12

        ...setSuggestParameters({ basedOn: "Last 3 months", wait: 1000 }),
        checkKanbanRecordQty("monthly_demand", "suggest_test", 8), // 24 / 3 = 8 with quaterly
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 4), // 24 / 3* 1 (28 days ~= 1 month) * 50% = 4
        checkKanbanRecordHighlight("suggest_test", 1),

        ...setSuggestParameters({ basedOn: "Forecasted", wait: 1000 }),
        checkKanbanRecordQty("forecasted", "suggest_test", 100), // Move out of 100 in 20days
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 50), // 100 * 50%
        checkKanbanRecordHighlight("suggest_test", 1),

        toggleSuggest(), // TURN Suggest off
        {
            trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view .o_kanban_record",
            async run() {
                await new Promise((r) => setTimeout(r, 1000));
                const cards = [...document.querySelectorAll(".o_kanban_record")];
                const product_card = [...document.querySelectorAll(".o_kanban_record")].find((el) =>
                    el.textContent.includes("suggest_test")
                );
                if (product_card.className.includes("o_suggest_highlight")) {
                    throw new Error("suggest_test card still highlighted with suggest OFF");
                }
                if (product_card === cards[0]) {
                    throw new Error("suggest_test card still first with suggest OFF");
                }
            },
        },
        {
            content: "Go back to the dashboard",
            trigger: ".o_menu_brand",
            run: "click",
        },
    ],
});

/**
 * Tests record button add and remove, and add all filter
 * TO IMPROVE: Test category filters and pricelist selection
 */
registry.category("web_tour.tours").add("test_purchase_catalog_suggest_filter_and_actions", {
    steps: () => [
        ...freezeDateTime("2021-01-14 09:12:15"),
        { trigger: ".o_purchase_order" },
        {
            content: "Create a New PO",
            trigger: ".o_list_button_add",
            run: "click",
        },
        ...selectPOVendor("Julia Agrolait"),
        ...selectPOWarehouse("Base Warehouse: Receipts"),
        ...goToCatalogFromPO(),
        ...setSuggestParameters({ basedOn: "Last 7 days", nbDays: 28, factor: 50, wait: 1000 }),
        {
            content: "Add all suggestion to the PO",
            trigger: 'button[name="suggest_add_all"]',
            run: "click",
        },
        {
            content: "Wait for filter to be applied",
            trigger: '.o_facet_value:contains("In the Order")',
        },
        {
            content: "Remove product from purchase Order",
            trigger: 'button:contains("Remove"):not([disabled])',
            run: "click",
        },
        checkKanbanRecordQty("monthly_demand", "suggest_test", 52), // ceil(12 * 30/ 7)
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 24), // 12 * 4 * 50%
        checkKanbanRecordHighlight("suggest_test", 1),
        // Test concurent RPC bug on filter update
        {
            content: "Remove the in the po filter (which should be last filter)",
            trigger: '.o_facet_value:contains("In the Order")',
            async run(actions) {
                await actions.click(
                    [...document.querySelectorAll(".o_searchview_facet")]
                        .at(-1)
                        .querySelector(".o_facet_remove")
                );
            },
        },
        checkKanbanRecordHighlight("suggest_test", 1),
        checkKanbanRecordQty("monthly_demand", "suggest_test", 52),
        checkKanbanRecordQty("purchase_suggest", "suggest_test", 24),
        // Check adding from record button
        {
            content: "Add back suggestion with Card Button",
            trigger: ".o_product_catalog_buttons .btn:has(.o_catalog_card_suggest_add)",
            run: "click",
        },
        { trigger: ".fa-trash" }, // Wait till its added
        ...goToPOFromCatalog(),
        {
            content: "Check suggest_test was added to PO",
            trigger: "div.o_field_product_label_section_and_note_cell span",
            run() {
                const first_prod = this.anchor.textContent.trim();
                if (!first_prod.includes("suggest_test")) {
                    throw new Error("Expected product to be added to PO");
                }
            },
        }, // IMPROVE: check qty
        {
            content: "Go back to the dashboard",
            trigger: ".o_menu_brand",
            run: "click",
        },
    ],
});
