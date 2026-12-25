-- Pulizia locale vetrina "Villa Aurora – Demo VibeUp".
-- Idempotente. Non tocca account reali, info@ né gli admin.
-- Incolla nel SQL Editor di produzione quando la vetrina non serve più.

begin;

delete from public.slot_holds
where request_id in (
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a31',
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a32',
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a33'
);

delete from public.booking_payments
where booking_id in (
  select id from public.bookings
  where listing_id = '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11'
     or availability_request_id in (
       '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a31',
       '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a32',
       '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a33'
     )
);

delete from public.bookings
where listing_id = '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11'
   or availability_request_id in (
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a31',
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a32',
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a33'
   );

delete from public.availability_requests
where listing_id = '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11'
   or id in (
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a31',
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a32',
     '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a33'
   );

delete from public.listing_media
where listing_id = '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11';

delete from public.listings
where id = '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a11'
  and name = 'Villa Aurora – Demo VibeUp';

delete from auth.users
where id in (
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a21',
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a22',
  '7c0a4e21-9b3f-4d8a-a6e1-2f5c8d9b0a23'
)
and email like '%@invalid.vibeup.demo';

commit;
