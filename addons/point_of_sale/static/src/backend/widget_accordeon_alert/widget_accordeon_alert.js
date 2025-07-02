import { registry } from "@web/core/registry";
import { Component, markup } from "@odoo/owl";
import { standardWidgetProps } from "@web/views/widgets/standard_widget_props";

export class AccordeonAlertWidget extends Component {
    static template = "AccordeonAlert";
    static props = {
        ...standardWidgetProps,
        decoration: { type: String },
        icon: { type: String, optional: true },
        header: { type: String },
        body: { type: String },
    };
    static NEXT_ID = 0;

    setup() {
        this.id = `accordeon-alert-${AccordeonAlertWidget.NEXT_ID++}`;
    }
}

export const accordeonAlertWidget = {
    component: AccordeonAlertWidget,
    extractProps: ({ attrs }) => ({
        decoration: attrs.decoration,
        icon: attrs.icon,
        header: markup(attrs.header || ""),
        body: markup(attrs.body || ""),
    }),
};

registry.category("view_widgets").add("accordeon_alert", accordeonAlertWidget);
