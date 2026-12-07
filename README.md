# Gro Bulla

Website and online shop for Gro Bulla, a nutrient-fortified bulla (enset starch) food for kids from Southern Ethiopia.

Built with Next.js (App Router), React, Tailwind CSS v4, Framer Motion, Postgres + Drizzle, and Chapa / Telebirr payments.

## Getting started

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Copy `.env.example` to `.env.local` and fill it in. You need at least `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` and `CHAPA_SECRET_KEY`. Any Postgres works, for example a free Neon or Supabase database, or a local one.

3. Create the tables and the starter data:

   ```bash
   pnpm db:migrate
   pnpm db:seed
   ```

4. Start the site:

   ```bash
   pnpm dev
   ```

5. Open http://localhost:3000/admin, sign in with `ADMIN_PASSWORD`, set a price on the product and make it available. It then shows up on http://localhost:3000/order.

## How ordering and payment work

The payment code under `server/payments/paymenProcessing/` was copied from the target-jobs project.

1. `/order` sends product ids and quantities to `POST /api/orders`. The server reads the prices from the database, calculates the total and saves a `PENDING` order with a unique reference (`gro_<uuid>`). It then sends the customer to Chapa's or Telebirr's payment page.
2. After paying, the customer comes back to `/order/return`. That page asks the provider directly whether the payment went through.
3. The provider also calls a webhook (`/api/webhooks/chapa` or `/api/webhooks/telebirr`). The webhook checks the signature, then also asks the provider directly; it never trusts the webhook's own claims.
4. Both paths go through `server/payments/reconcile.ts`. It marks the order `PAID` only if the amount and currency the provider confirmed match the order total. Running it twice for the same order is safe.

### Chapa

- Use test keys from the Chapa dashboard while developing.
- For webhooks, add one on the Chapa dashboard pointing at `https://<your-domain>/api/webhooks/chapa`, and put its secret hash in `CHAPA_WEBHOOK_SECRET`. Webhooks without a valid signature are rejected.
- Locally, Chapa can't reach your webhook. The return page still confirms payments.

### Telebirr (direct)

- This needs an Ethio Telecom merchant account. Fill in the `Fabric_App_ID`, `App_Secret`, `Merchant_AppId`, `Short_Code` and `TELEBIRR_PRIVATE_KEY_PEM` variables. Telebirr stays hidden on the order page until they're all set.
- Set `TELEBIRR_WEBHOOK_PUBLIC_KEY` too, otherwise every Telebirr webhook is rejected.
- **This path has not been tested end to end yet.** It also wasn't used in production in target-jobs. Test it in the Telebirr sandbox (`TELEBIRR_DEV_MODE=true`) before going live. Telebirr may require your server's IP address to be whitelisted.

## Admin (`/admin`)

Protected by a single shared password (`ADMIN_PASSWORD`). Sessions last 7 days.

- **Orders:** search and filter orders, see order details, move paid orders through Processing → Delivered (or Cancelled), and re-check a pending payment.
- **Products:** add and edit products or pack sizes, with price, description, image path and display order. A product can't be made available without a price. A product that already has orders is hidden rather than deleted.
- **Settings:** delivery fee, and which payment methods are set up.

## Scripts

- `pnpm dev`: start the dev server
- `pnpm build`: production build
- `pnpm start`: serve the production build
- `pnpm lint`: run ESLint
- `pnpm typecheck`: TypeScript check
- `pnpm db:generate`: create a migration after changing `server/db/schema.ts`
- `pnpm db:migrate`: apply migrations
- `pnpm db:seed`: create the settings row and a starter product
- `pnpm db:studio`: browse the database

## Structure

- `app/page.tsx`: home page, built from the section components in `components/`
- `app/order/`: order page (`page.tsx`) and payment return page (`return/`)
- `app/admin/`: admin login, the panel pages and the server actions (`actions.ts`)
- `app/api/`: order creation, status, reconcile and provider webhooks
- `server/db/`: database schema and connection
- `server/payments/`: checkout, reconcile and fulfill logic, plus the copied provider library
- `server/admin/`: admin session handling
- `proxy.ts`: redirects `/admin` to the login page when signed out
- `lib/env.ts`: environment variable validation
