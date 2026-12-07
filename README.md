# Udaan International Travels: bookings & ledgers

A small web app for the owner to manage air-ticket bookings, money from customers,
money owed to vendors (issuing parties), reissues/refunds, and a printable slip.

## Start it

```bash
./start.sh
```

Then open http://localhost:3000. On a phone on the same Wi-Fi, open `http://<this-mac's-ip>:3000`.

For everyday use, start the faster production version: `./start.sh prod`.

Sample data (made-up names and numbers) for trying it out:

```bash
./start.sh seed --reset
```

This **deletes everything** in the database and loads 16 sample bookings. Without `--reset` it only loads into an empty database.

Node.js is installed in `~/.local/node` (no admin rights needed). `start.sh` puts it on the PATH.

## Where the data lives

Everything is in one file: `data/udaan.db` (SQLite). **Back it up** by copying that file
somewhere safe, e.g. Google Drive, once a day.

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

## Printable slip

Booking → **Print slip**. It shows passengers, flights, PNR, ticket numbers and **one amount**,
which you can change before printing. Cost, vendor and profit are never printed.
Agency address/phone for the slip header: `src/lib/agency.ts`.

## Code map

- `src/lib/db.ts`: database schema and ledger rules
- `src/lib/queries.ts`: balances, ledgers, dashboard numbers
- `src/app/actions.ts`: saving bookings, payments, reissues, refunds
- `src/app/(app)/…`: screens (dashboard, bookings, customers, vendors, payments)
- `src/app/slip/[id]`: printable slip
- UI components: shadcn/ui (`src/components/ui`)
