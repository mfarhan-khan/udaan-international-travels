# Udaan International Travels: bookings & ledgers

A small web app for the owner to manage air-ticket bookings, money from customers,
money owed to vendors (issuing parties), reissues/refunds, and a printable slip.

## Start it

```bash
./start.sh
```

Then open http://localhost:3000 and sign in with the owner's email and password.

Node.js is installed in `~/.local/node` (no admin rights needed). `start.sh` puts it on the PATH.

## Settings (`.env.local`)

The app needs three values from Supabase in `udaan/.env.local` (never committed to git).
The hosting site needs the same three as environment variables.

| Name | Where to find it in Supabase |
|---|---|
| `DATABASE_URL` | Connect → Transaction pooler URI (port 6543), with the database password filled in (URL-encode symbols such as `@` → `%40`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → Data API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API Keys → Publishable key |

Never use the **secret** key here.

## Where the data lives

In Supabase (Postgres). The tables are described in `db/schema.sql`.

```bash
./start.sh setup-db          # create/update the tables (safe to run again)
./start.sh seed --reset      # DELETES everything, loads 16 made-up sample bookings
```

Tables are hidden from Supabase's public Data API (row level security on, no policies);
only the app's server talks to the database.

## Login

Only the owner can use the app. In Supabase → Authentication:
- **Sign In / Providers → Email**: sign-ups turned **off**.
- **Users → Add user**: the owner's email and password.

Every page, the backup download and every save checks the login.

## Backups

Supabase's free plan keeps **no backups**. Dashboard → **Backup** downloads every record
as one file (`udaan-backup-YYYY-MM-DD.json`). Save it somewhere safe (e.g. Google Drive) regularly.

To put a backup back (this **replaces everything** in the database):

```bash
./start.sh restore path/to/udaan-backup-YYYY-MM-DD.json
```

## On the phone

Open the site in Safari (iPhone) or Chrome (Android) → Share / menu → **Add to Home Screen**.
It opens full-screen with the "U" icon, like an app.

## Hosting (Vercel)

The app is deployed on Vercel from the GitHub repo; every push to `main` deploys again.
`vercel.json` runs the server in Tokyo (`hnd1`), next to the Supabase database.
The three settings above go in Vercel → Project → Settings → Environment Variables.

## Speed

The app server should run in the same region as the Supabase database. Every page makes several
database calls, and each one crosses the distance between the server and the database.

## How the money works

| Booking | Customer side | Vendor side |
|---|---|---|
| New ticket | + selling price | + cost |
| Reissue | + extra charge | + extra cost |
| Refund | − refund to customer | − refund from vendor |
| Payment | − money received / + refund paid | − money paid / + money returned |

- **Customer balance** > 0 means they owe you; < 0 means you owe them a refund.
- **Vendor balance** > 0 means you owe the vendor; < 0 means the vendor owes you.
- **Profit** per booking = what the customer pays − what the vendor charges (after reissues/refunds).
- Vendor payments can be linked to one ticket or left "on account" (e.g. paid for 2 of 5 tickets).

## Accounts (profit, loss and office expenses)
The **Accounts** screen puts every rupee in one book: customer payments (+), vendor payments (−), and office entries.
- **Add expense:** rent, salaries, bills, and so on. These lower profit. "Owner took money" lowers cash but not profit.
- **Money in:** "Opening balance" (your cash on the first day) and "Owner added money" raise cash but not profit. "Other income" counts as profit.
- **Net profit** for a period = ticket profit (sale − cost, after reissues and refunds) + other income − office expenses.
- **Money in hand** = everything received − everything paid, split by Cash, Bank, JazzCash, etc.

## Loans (money lent or borrowed)
The **Loans** tab (under **More** on phones) is for people who are not customers or vendors.
- Add a person, then record **I gave money** (lent, or paid back) or **I received money** (borrowed, or got paid back).
- Balance shows "Owes you" or "You owe".
- Loans change **money in hand** and show in the Account book, but never change profit.

## Total profit and its start date
Accounts and the Dashboard show **Total profit since <date>**. Tap ✎ on Accounts to change the date.
It is stored in the `settings` table as `profit_start`.

## Editing, deleting and search

- Every money entry has a ✎ (edit) and 🗑 (delete) icon: payments, reissues and refunds, office expenses and money in, and loan entries. You'll find them on the Payments tab, the Accounts book, customer and vendor statements, a booking's history and a loan statement.
- Customers, vendors and loan people can be edited and deleted from their lists. Delete is refused while they still have bookings, payments or entries, so no history is lost by accident.
- Bookings can be deleted from the Bookings list (🗑 on each row) or the Delete button on the booking page. This also deletes its payments, after a warning.
- A new booking can record money paid to the vendor straight away ("Vendor paid now"), as well as money received from the customer.
- Bookings, Customers, Vendors, Payments, Accounts and Loans each have a search box (name, phone, PNR, note, method or amount).

## Printable slip

Booking → **Print slip**. It shows passengers, flights, PNR, ticket numbers and **one amount**,
which you can change before printing. Cost, vendor and profit are never printed.
Agency address/phone for the slip header: `src/lib/agency.ts`.

## Code map

- `db/schema.sql`: tables and the `booking_totals` view (ledger rules)
- `src/lib/db.ts`: database connection and the `sql()` helper
- `src/lib/auth.ts`, `src/proxy.ts`, `src/app/login`: owner login (Supabase Auth)
- `src/app/backup/route.ts`, `scripts/restore.mts`: backup download and restore
- `src/lib/queries.ts`: balances, ledgers, dashboard numbers
- `src/app/actions.ts`: saving bookings, payments, reissues, refunds
- `src/app/(app)/…`: screens (dashboard, bookings, customers, vendors, payments, accounts, loans)
- `src/app/slip/[id]`: printable slip
- UI components: shadcn/ui (`src/components/ui`)
