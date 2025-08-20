/**
 * Clicks on the "Catalog" button below the purchase order lines
 */
export function goToCatalogFromPO() {
    return [
        {
            content: "Go to product catalog",
            trigger: 'button[name="action_add_from_catalog"]',
            run: "click",
        },
        { trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view" },
    ];
}

/**
 * Clicks on the "Back to Order" button from the Catalog view
 */
export function goToPOFromCatalog() {
    return [
        {
            content: "Go back to the PO",
            trigger: "button.o-kanban-button-back",
            run: "click",
        },
        { trigger: ".o_form_view.o_purchase_order" },
    ];
}

/**
 * Toggles the Suggest feature ON/OFF
 */
export function toggleSuggest() {
    return {
        trigger: 'div[name="search-suggest-toggle"] input',
        run: "click",
    };
}

/**
 * Sets the Suggest UI parameters
 * @param {string} basedOn The label value of the "Replenish based on" select options (eg. "Last 3 months")
 * @param {number} nbDays The value of the "Replenish for" input (eg. 90)
 * @param {number} factor The value of the "x ...%" input (eg. 50)
 * @param {number} wait Numebr of milliseconds before going to next step (eg. 1000).
 * *I couldn't find a workaround for the Timeout, because nothing on UI changes, just need to wait server round trip.
 */
export function setSuggestParameters({
    basedOn = false,
    nbDays = false,
    factor = false,
    wait = false,
}) {
    const steps = [];
    if (basedOn) {
        steps.push({
            trigger: ".o_TimePeriodSelectionField",
            async run(actions) {
                await actions.click(this.anchor.querySelector(".o_select_menu_toggler"));
                await new Promise((r) => setTimeout(r, 300));
                await actions.click(`.o_popover .o_select_menu_item:contains('${basedOn}')`);
            },
        });
    }
    if (nbDays) {
        steps.push({
            trigger: "input.o_PurchaseSuggestInput:eq(0)",
            run: `edit ${nbDays}`,
        });
    }
    if (factor) {
        steps.push({
            trigger: "input.o_PurchaseSuggestInput:eq(1)",
            run: `edit ${factor}`,
        });
    }
    if (wait) {
        steps.push({
            trigger: ".o_TimePeriodSelectionField",
            async run() {
                await new Promise((r) => setTimeout(r, wait));
            },
        });
    }
    return steps;
}

/**
 * Checks a numeric value on the KanbanRecord matches expected
 * @param {string} field Kanban record field (eg. monthly_demand, forecasted or purchase_suggest)
 * @param {string} product product display name
 * @param {number} expected_qty
 */
export function checkKanbanRecordQty(field, product, expected_qty) {
    return {
        trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view .o_kanban_record",
        run() {
            const rec = [...document.querySelectorAll(".o_kanban_record")].find((el) =>
                el.textContent.includes(product)
            );
            if (!rec) {
                throw new Error(`Kanban record for product: ${product} not found.`);
            }
            const demandEl = rec.querySelector(`[name="o_kanban_${field}_qty"]`);
            if (Number(demandEl.textContent.match(/\d+/)[0]) !== expected_qty) {
                throw new Error(`Expected ${field} ${expected_qty}; got ${demandEl.textContent}.`);
            }
        },
    };
}

/**
 * Checks a product Kanban is highlighted and in a specified place
 * @param {string} product product display name
 * @param {number} expected_order  1 == [0], 2 == [1] ...
 */
export function checkKanbanRecordHighlight(product, expected_order) {
    return {
        trigger: ".o_kanban_view.o_purchase_product_kanban_catalog_view .o_kanban_record",
        run() {
            const cards = [...document.querySelectorAll(".o_kanban_record")];
            const product_card = [...document.querySelectorAll(".o_kanban_record")].find((el) =>
                el.textContent.includes(product)
            );
            if (!product_card.className.includes("o_suggest_highlight")) {
                throw new Error(`${product} kanban card not highlighted.`);
            }
            if (product_card !== cards[expected_order - 1]) {
                throw new Error(`${product} was not the card number ${expected_order}.`);
            }
        },
    };
}
