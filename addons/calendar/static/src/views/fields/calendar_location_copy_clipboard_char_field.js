
import {
    copyClipboardCharField,
    CopyClipboardCharField,
} from "@web/views/fields/copy_clipboard/copy_clipboard_field";
import { registry } from "@web/core/registry";

class CalendarLocationCopyClipboardCharField extends CopyClipboardCharField {
    static template = "calendar.CalendarLocationCopyClipboardCharField";

    onClickClearLocation() {
        this.props.record.clearLocation();
    }
}

export const calendarLocationCopyClipboardCharField = {
    ...copyClipboardCharField,
    component: CalendarLocationCopyClipboardCharField,
    additionalClasses:
        (copyClipboardCharField.additionalClasses || []).concat(["o_field_CopyClipboardChar"]), // preserve most of the original style
};
registry.category("fields").add("CalendarLocationCopyClipboardChar", calendarLocationCopyClipboardCharField);
