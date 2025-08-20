import { DiscussApp } from "@mail/core/public_web/discuss_app_model";
import { fields } from "@mail/model/misc";

import { router } from "@web/core/browser/router";
import { patch } from "@web/core/utils/patch";

patch(DiscussApp.prototype, {
    setup() {
        super.setup(...arguments);
        this.activeMeetingThread = fields.One("Thread", {
            compute() {
                return this.thread?.inMeeting ? this.thread : null;
            },
            onUpdate() {
                this.setMeetingURL();
            },
        });
    },
    setMeetingURL() {
        router.pushState({
            meeting: this.activeMeetingThread ? true : undefined,
        });
    },
});
