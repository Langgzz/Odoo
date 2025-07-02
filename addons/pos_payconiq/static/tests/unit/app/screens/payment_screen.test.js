import { test, expect, describe } from "@odoo/hoot";
import { mountWithCleanup } from "@web/../tests/web_test_helpers";
import { setupPosEnv } from "@point_of_sale/../tests/unit/utils";
import { definePosModels } from "@point_of_sale/../tests/unit/data/generate_model_definitions";
import { PaymentScreen } from "@point_of_sale/app/screens/payment_screen/payment_screen";

definePosModels();

describe("payment_screen.js", () => {
    describe("sendPaymentToProvider", () => {
        test("Failed to create payment", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: -1, // <-- Invalid amount to trigger failure
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: -1, // <-- Invalid amount to trigger failure
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                const actual = await paymentScreen.sendPaymentToProvider(line);
                expect(actual).toBe(false);
            }
        });

        test("Success to create payment", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                const actual = await paymentScreen.sendPaymentToProvider(line);
                expect(actual).toBe(true);
                expect(line.payconiq_id).toBe("azertyuiop");
                expect(line.qr_code).toBe("https://example.com/qrcode/azertyuiop");
                expect(line.payment_status).toBe("waitingScanInstantQR");

                if (line.payment_method_id.instant_qr_usage === "display") {
                    expect({
                        ...line.qrPaymentData,
                        close: typeof line.qrPaymentData.close,
                    }).toEqual({
                        qrCode: "https://example.com/qrcode/azertyuiop",
                        name: "Payconiq Display",
                        amount: "$\u00A010.00",
                        close: "function",
                    });
                } else if (line.payment_method_id.instant_qr_usage === "sticker") {
                    expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(
                        true
                    );
                }
            }
        });
    });

    describe("sendPaymentCancelToProvider", () => {
        test("Failed to cancel payment but it does not block UI flow", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "failed-ui-flow",
                qr_code: "https://example.com/qrcode/failed",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "failed-ui-flow",
                qr_code: "https://example.com/qrcode/failed",
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                const actual = await paymentScreen.sendPaymentCancelToProvider(line);

                expect(actual).toBe(false);
                expect(line.payment_status).toBe("retry");
                expect(store.paymentTerminalInProgress).toBe(false);
                expect(line.qrPaymentData).toBeEmpty();
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(false);
            }
        });

        test("Failed to cancel payment and prevent further ui updates", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "failed",
                qr_code: "https://example.com/qrcode/failed",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "failed",
                qr_code: "https://example.com/qrcode/failed",
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                const actual = await paymentScreen.sendPaymentCancelToProvider(line);

                expect(actual).toBe(false);
                expect(line.payment_status).toBe("waitingScanInstantQR");
                expect(store.paymentTerminalInProgress).toBe(true);
                expect({
                    ...line.qrPaymentData,
                    close: typeof line.qrPaymentData.close,
                }).toEqual({
                    qrCode: "https://example.com/qrcode/failed",
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: "function",
                });
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(true);
            }
        });

        test("Success to cancel payment", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                const actual = await paymentScreen.sendPaymentCancelToProvider(line);

                expect(actual).toBe(true);
                expect(line.payment_status).toBe("retry");
                expect(store.paymentTerminalInProgress).toBe(false);
                expect(line.qrPaymentData).toBeEmpty();
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(false);
            }
        });
    });

    describe("Bus pos_sync_payconiq", () => {
        test("SUCCEEDED", async () => {
            const store = await setupPosEnv();
            const order = store.addNewOrder();

            const product = store.models["product.product"].get(5);
            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            await store.addLineToCurrentOrder(
                {
                    product_id: product,
                    product_tmpl_id: product.product_tmpl_id,
                    price_unit: 20,
                    qty: 1,
                    tax_ids: [],
                },
                {}
            );
            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingPaymentInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingPaymentInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });

            const lines = [paymentLineDisplay, paymentLineSticker];
            for (let i = 0; i < lines.length; i++) {
                const isLast = i === lines.length - 1;
                const line = lines[i];

                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                await paymentScreen._onPayconiqSync({ status: "SUCCEEDED", uuid: line.uuid });
                await new Promise((resolve) => setTimeout(resolve, 200)); // Wait for the validate order (async)

                expect(line.payment_status).toBe("done");
                expect(store.paymentTerminalInProgress).toBe(false);
                expect(line.qrPaymentData).toBeEmpty();
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(false);
                expect(paymentScreen.currentOrder.state).toBe(isLast ? "paid" : "draft");
            }
        });

        test("IDENTIFIED", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                await paymentScreen._onPayconiqSync({ status: "IDENTIFIED", uuid: line.uuid });

                expect(line.payment_status).toBe("waitingPaymentInstantQR");
                expect(store.paymentTerminalInProgress).toBe(true);
                expect({
                    ...line.qrPaymentData,
                    close: typeof line.qrPaymentData.close,
                }).toEqual({
                    qrCode: "https://example.com/qrcode/azertyuiop",
                    name: line.payment_method_id.name,
                    close: "function",
                    amount: "$\u00A010.00",
                });
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(true);
            }
        });

        test("FAILED", async () => {
            const store = await setupPosEnv();
            const order = store.getOrder();

            const paymentMethodDisplay = store.models["pos.payment.method"].get(4);
            const paymentMethodSticker = store.models["pos.payment.method"].get(5);

            const paymentScreen = await mountWithCleanup(PaymentScreen, {
                props: { orderUuid: order.uuid },
            });
            const paymentLineDisplay = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodDisplay.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });
            const paymentLineSticker = store.models["pos.payment"].create({
                pos_order_id: order.id,
                payment_method_id: paymentMethodSticker.id,
                amount: 10,
                payment_status: "waitingScanInstantQR",
                payconiq_id: "azertyuiop",
                qr_code: "https://example.com/qrcode/azertyuiop",
            });

            for (const line of [paymentLineDisplay, paymentLineSticker]) {
                store.paymentTerminalInProgress = true;
                line.qrPaymentData = {
                    qrCode: line.qr_code,
                    name: line.payment_method_id.name,
                    amount: "$\u00A010.00",
                    close: () => {},
                };
                store.stickerPaymentsInProgress.add(line.payment_method_id.id);

                await paymentScreen._onPayconiqSync({ status: "FAILED", uuid: line.uuid });

                expect(line.payment_status).toBe("retry");
                expect(store.paymentTerminalInProgress).toBe(false);
                expect(line.qrPaymentData).toBeEmpty();
                expect(store.stickerPaymentsInProgress.has(line.payment_method_id.id)).toBe(false);
            }
        });
    });
});
