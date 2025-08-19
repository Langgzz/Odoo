import { usePopover } from "@web/core/popover/popover_hook";
import { AvatarCardPopover } from "@mail/discuss/web/avatar_card/avatar_card_popover";
import { useService } from "@web/core/utils/hooks";
import { ImStatus } from "@mail/core/common/im_status";

import { Component } from "@odoo/owl";

export class StatusAvatar extends Component {
    static template = "stock.StatusAvatar";
    static components = { Popover: AvatarCardPopover ,ImStatus};
    static props = {
        resModel: { type: String },
        resId: { type: Number },
        canOpenPopover: { type: Boolean, optional: true },
        cssClass: { type: [String, Object], optional: true },
        displayName: { type: String, optional: true },
        noSpacing: { type: Boolean, optional: true },
    };
    static defaultProps = {
        canOpenPopover: true,
    };

    setup() {
        this.avatarCard = usePopover(this.constructor.components.Popover);
        this.store = useService("mail.store");
        if (this.props.resModel === 'res.users' && this.props.resId) {
            this.store.fetchStoreData("avatar_card", { user_id: this.props.resId });
        }
    }

    get canOpenPopover() {
        return this.props.canOpenPopover && !this.env.isSmall && !!this.props.resId;
    }

    get popoverProps() {
        return {
            id: this.props.resId,
        };
    }

    get user() {
        if (this.props.resModel === 'res.users' && this.props.resId) {
            return this.store["res.users"].get(this.props.resId);
        }
        return null;
    }

    onClickAvatar(ev) {
        const target = ev.currentTarget;
        if (!this.avatarCard.isOpen && this.canOpenPopover) {
            this.avatarCard.open(target, this.popoverProps);
        }
    }
}
