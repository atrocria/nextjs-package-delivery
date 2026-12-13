This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

<img width="1913" height="994" alt="image" src="https://github.com/user-attachments/assets/4e00bf9a-49af-4dbe-be73-1cef2e7759e7" />

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Supabase setup

1. Create a Supabase project and enable Email authentication under **Authentication → Providers**.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key from **Project Settings → API**.
   On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. Restart the Next.js development server after editing `.env.local`.

Email/password registration and login use Supabase Auth. Passwords are handled and securely hashed by Supabase Auth; the application does not store passwords in its own tables. Each new registration becomes an active `CUSTOMER` profile and receives a matching `customers` record through a database trigger.

The registration form and signup action require matching passwords of at least 8 characters with an uppercase letter, a lowercase letter, and a digit. Phone numbers must contain 11 digits starting with `01`, and addresses are limited to 255 characters. These application checks apply to signup through this app; configure Supabase Auth separately for password policies on direct Auth API calls.

`models/account.ts` defines the customer and profile records, plus the transient login and registration inputs. Credentials are sent to Supabase Auth, not stored in `customers` or `profiles`.

Administrators use `/admin` to search customer accounts, promote customers to administrators, and permanently remove eligible accounts; `/couriers` manages courier details and availability. All roles use the same email/password login and logout. To add staff, the person first registers through the existing registration page, then an active administrator assigns the role to that account. The management pages require `SUPABASE_SERVICE_ROLE_KEY` to be set in the server environment; keep it private and never prefix it with `NEXT_PUBLIC_`. Account deletion permanently removes the Supabase Auth user and can be blocked when database records still reference the account. Couriers can permanently delete only their own account from their dashboard after confirming their password.

## Signed-out example data

When Supabase is configured but there is no session, the dashboard and example parcel records show labeled, read-only example data. Edit `utils/demo-parcels.ts` to change it, or set `demoParcelsEnabled` to `false` to restore the sign-in redirects. Example records are not saved to Supabase. Registration and updates still require authentication; connection and other authentication errors are shown rather than replaced with examples.

The tracking page supports signed-out lookups with a masked recipient; pickup and delivery addresses, weight, and free-form history locations are omitted from public tracking. Signed-in parcel details remain subject to the existing access policies. Apply the public tracking privacy migration to each database before relying on this protection.

The connected project also contains four separate school-demo parcels for the recently created customer account. These are real database rows, marked `[SCHOOL DEMO]` in their descriptions and tracking-history remarks. They can be edited in the Supabase table editor. To remove just these examples, run the following in the SQL editor (the transaction rolls back if another record, such as a delivery assignment, still references a parcel):

```sql
begin;
delete from public.tracking_history
where parcel_id in (
  select parcel_id from public.parcels
  where customer_id = '5197abc2-81fd-4d9f-bc6b-ebffd17f1266'
    and description like '[SCHOOL DEMO]%'
);
delete from public.parcels
where customer_id = '5197abc2-81fd-4d9f-bc6b-ebffd17f1266'
  and description like '[SCHOOL DEMO]%';
commit;
```

Signed-in users can open their profile menu in the navigation. Settings allows users to update their email, phone and address after confirming their password. Email changes use Supabase Auth and may require confirmation using links sent to the old and/or new address, depending on the project's Auth settings; the current email remains in use until confirmation. Phone and address are saved separately, so a failed email change does not undo those updates. Logging out uses Supabase Auth.

<img width="1914" height="1000" alt="image" src="https://github.com/user-attachments/assets/6056dfe0-b401-488d-807b-906efbe6297b" />


## Three-tier architecture

The request path is **React UI → Next.js server functions → server-only data access → Supabase**:

- **Presentation:** `app/` and `components/` contain pages, form state, and styling. Pages call server functions instead of querying Supabase directly.
- **Application:** `server/actions/` validates requests, checks the authenticated user and role, and coordinates operations. These server functions can be called directly over the network, so they check authorization independently of the UI.
- **Data:** `server/data/` contains database and Auth calls, using the current user's Supabase session. Staff account administration uses a server-only Supabase service-role client after checking the signed-in administrator's role; never expose or commit its key. Postgres tables, database functions, and row-level security remain the final authority for the rest of the application.

`models/database.ts` is a typed snapshot of the connected public tables and functions; `models/parcel.ts` defines the parcel data used by the UI and `models/shipping.ts` describes shipping drafts. The snapshot was checked against Supabase-generated types, but TypeScript cannot check a running database for schema changes. After changing the database, regenerate types using the Supabase tooling, review and update the snapshot and validations, then run `node --experimental-strip-types --test tests/model-validation.test.mjs` (Node.js 22.6+) and `npx tsc --noEmit`. Server-side validation rejects malformed inputs, but database constraints, policies, and errors are still necessary.

The connected project may include a legacy `shipping_drafts` table, but the shipping wizard no longer reads or writes it. The shipping registration migration records additional parcel preferences.

## Parcel workflow and roles

The connected Supabase project owns the parcel workflow. The backend uses database functions, a trigger, RLS policies, and indexes:

- `register_parcel` stores the recipient, addresses, optional description, and weight. The `parcels_generate_tracking_number` trigger creates the unique `PLP-YYYYMMDD-########` tracking number inside Supabase and adds the first tracking-history row.
- `assign_user_role` promotes a registered customer to `ADMIN` or `DELIVERY`; a courier promotion requires a staff number.
- `assign_parcel_delivery` lets an administrator assign a parcel to an active courier.
- `record_delivery_status` allows only that assigned courier to advance the approved delivery states and records each update in `tracking_history`.
- `confirm_parcel_received` lets the owning active customer or an active administrator confirm a delivered parcel as received and records the confirmation in tracking history. Customers who have not received a delivered parcel can use the support page instead.
- `cancel_customer_parcel` lets the owning active customer cancel a registered parcel before pickup, cancels any active courier assignment, and records the cancellation in tracking history.

Role differences in the dashboard:

- Customers can register and view their own parcels.
- Administrators can view all operational parcels, promote registered accounts, and assign couriers.
- Courier personnel get an assigned-delivery dashboard and a full-screen delivery workspace. Registered assignments await pickup; after pickup, couriers advance the existing statuses or report a failed delivery with a required reason. Customers still confirm receipt.

### Courier workspace

Apply the courier workspace migration to the target Supabase database before using courier dashboards or changing assignments. Existing couriers default to Available. In Settings they can save vehicle type and registration and change availability separately from their contact details. Unavailable couriers cannot receive new assignments; existing assignments remain active.

The delivery map uses Leaflet and OpenStreetMap tiles. Navigation is limited to an approximate bounding box covering Peninsular Malaysia, which also includes some neighboring areas. The closest zoom levels enlarge tiles beyond their native resolution. Apply the shipping map pins migration to save pickup and delivery pins for new shipments. Older parcels without saved coordinates require a manual pin unless their address is an exact latitude, longitude pair. When the courier selects **Use my location**, a dashed line connects their position to the pin; it is a straight-line guide, **not road directions**. The map does not geocode addresses or calculate road routes. The courier can open Google Maps directions for the displayed address. Map tile requests can disclose the viewed area to the tile provider; opening Google Maps sends the selected address to Google. The public OpenStreetMap tile service is best-effort and subject to its [usage policy](https://operations.osmfoundation.org/policies/tiles/); use an appropriate provider or self-host tiles for production. Configure `NEXT_PUBLIC_COURIER_TILE_URL` before building to change the tile URL and ensure the provider's attribution requirements are met. Do not use the public Nominatim geocoder for parcel tracking.

On mobile, pinch to zoom; the map's information icon explains the selected pin, while the location and pin icons retain their usual actions.

Run `tests/courier-workspace.sql` against a disposable Supabase database after applying its migrations; the test rolls back its fixture data. The test requires the existing parcel workflow schema and functions.
Run `tests/shipping-map-pins.sql` the same way to check shipping pin persistence and legacy registration.

To establish the first administrator, register the intended account normally, then run this once in the Supabase SQL Editor with that account's UUID:

```sql
update public.profiles
set role = 'ADMIN'
where user_id = '<administrator-user-uuid>';

insert into public.admins (user_id, full_name)
select user_id, coalesce(full_name, 'Administrator')
from public.profiles
where user_id = '<administrator-user-uuid>'
on conflict (user_id) do nothing;
```

After that, use the administrator dashboard to promote courier personnel and assign parcels. This avoids creating or exposing passwords outside Supabase Auth.

The Shipping wizard keeps progress in the current browser tab's session storage, including across the sign-in redirect. Closing the tab ends that session; drafts are not restored from the database. The final step registers a parcel. The requested delivery date, time window, and payment preference are stored with the parcel; they are preferences, and no payment is collected. The former `/parcels/new` URL redirects to Shipping.

The cancellation confirmation's 48-hour refund message is demo copy; this app does not process payments or refunds.
Cancellation authorization and transition checks can be run on a disposable Supabase database using `tests/customer-parcel-cancellation.sql`; the test rolls back its fixture data.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

This app accesses Supabase with its project URL and publishable key. Staff account management additionally requires the server-only service-role key described above; the rest of the application does not need it.

1. In Supabase, open the project and copy the **Project URL** and **Publishable key** from the **Connect** panel or **Project Settings → API**.
2. In Vercel, open the project and go to **Settings → Environment Variables**. Add:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
   ```

   Enable both variables for Production and Preview. Enable Development too if you use Vercel CLI or `vercel env pull`. Only add `SUPABASE_SERVICE_ROLE_KEY` as a separate server-only secret when staff management is needed; never give it a `NEXT_PUBLIC_` prefix, since those variables are included in the browser bundle.
3. Redeploy the Vercel project after adding the variables. `NEXT_PUBLIC_` values are inlined during `next build`, so an existing deployment will not pick them up until it is rebuilt.
4. In Supabase, open **Authentication → URL Configuration**:
   - Set **Site URL** to the production Vercel URL, such as `https://your-project.vercel.app`.
   - Add `http://localhost:3000/**` for local development.
   - Add `https://your-project.vercel.app/**` for production.
   - If previews need auth, add the Vercel preview pattern for the account or team, such as `https://*-your-team.vercel.app/**`.
5. Confirm the required tables and database functions exist in the Supabase project, the relevant roles have API access, and Row Level Security policies permit the authenticated user to access only their intended rows.

After deployment, the red `Supabase is not configured` banner should disappear. Visit `/verify` to check the connection and sign up/sign in to test Auth and protected data access.
