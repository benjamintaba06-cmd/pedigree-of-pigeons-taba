REVOKE EXECUTE ON FUNCTION public.get_active_sales_market_details() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_active_sales_market() FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.create_taba_invitation(text) FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_my_sales_listing_views(uuid) FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.get_shared_pigeon_pedigree(uuid) FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.record_sales_listing_view(uuid) FROM authenticated, anon;
REVOKE EXECUTE ON FUNCTION public.submit_pigeon_sale(uuid, uuid) FROM authenticated, anon;
