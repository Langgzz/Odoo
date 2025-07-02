-- disable payconiq payment profiles
UPDATE payconiq_payment_profile
SET
   name = NULL,
   api_key = NULL,
   payment_profile_id = NULL,
   payment_provider_id = NULL;
