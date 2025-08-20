import { PosStore } from "@point_of_sale/app/services/pos_store";
import { EpsonPrinter } from "@pos_epson_printer/app/utils/payment/epson_printer";
import { patch } from "@web/core/utils/patch";

patch(PosStore.prototype, {
    afterProcessServerData() {
        var self = this;
        const config = self.config
        const printerType = config.epson_printer_ip ? "epson_epos" : "epson_server_direct"; // to adjust
        return super.afterProcessServerData(...arguments).then(function () {
            if ((config.other_devices && config.epson_printer_ip) || config.epson_server_direct_print_url) {
                self.hardwareProxy.printer = new EpsonPrinter({ ip: config.epson_printer_ip, posConfigId: config.id, posData: self.data, printerType: printerType, busService: self.env.services.bus_service });
            }
        });
    },
    createPrinter(config) {
        const printerType = config.printer_type;
        if (printerType === "epson_epos" || printerType === "epson_server_direct") {
            return new EpsonPrinter({ ip: config.epson_printer_ip, posConfigId: config.id, printerType: printerType });
        } else {
            return super.createPrinter(...arguments);
        }
    },
});
