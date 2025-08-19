import { patch } from "@web/core/utils/patch";
import { DiscussApp } from "@mail/core/public_web/discuss_app_model";
import { browser } from "@web/core/browser/browser";

patch(DiscussApp.prototype, {
    setMeetingURL() {
        const url = new URL(browser.location.href);
        if (!this.activeMeetingThread) {
            url.searchParams.delete("meeting");
        } else if (!url.searchParams.has("meeting")) {
            url.searchParams.append("meeting", "1");
        }
        browser.history.replaceState(browser.history.state, null, url);
    },
});
