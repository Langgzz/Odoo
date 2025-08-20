# Iyzico

## Technical details

API: [Iyzico Checkout Form API](https://docs.iyzico.com/en/payment-methods/direct-charge/checkoutform)

This module integrates Iyzico using the generic payment with redirection flow based on form
submission provided by the payment module.

## Supported features

- Payment with redirection flow

## Module history

- `19.0`
  - The first version of the module is merged. odoo/odoo#210746

## Testing instructions

https://docs.iyzico.com/en/add-ons/test-cards

Iyzico provide different card details for different cases like success, failure with different cases.

### VISA

**Card Number**: `4543590000000006`

**Expiry Date**: any date in the future

**CVC Code**: any