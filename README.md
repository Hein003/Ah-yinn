# Ah-yinn

Ah-yinn is a simple Burmese inventory and buy-price notebook for tracking items, invoices, photos, and remaining stock.

The app was made for small shop use: record the buy price, suggested selling price, quantity bought, quantity sold, and quantity remaining.

## Features

- Burmese interface
- Login-only access through Supabase Auth
- Add items with buy price, markup, quantity, notes, and photo
- Save vendor invoice photos separately
- Link items to invoices
- Search item records
- Track total quantity, sold quantity, and remaining quantity
- Correct sold quantity if a mistake is entered
- Export item records to CSV
- Cloud storage through Supabase

## Tech

This is a plain static web app:

- `index.html`
- `styles.css`
- `app.js`
- Supabase for auth, database, and photo storage

There is no build step.

## Run Locally

From this folder, start a simple static server:

```powershell
python -m http.server 4173
```

Then open:

```text
http://localhost:4173
```

## Supabase Setup

Run the SQL in `supabase-schema.sql` in the Supabase SQL Editor for a new project.

If the project already existed before sales tracking was added, run `supabase-sales-migration.sql` once:

```sql
alter table public.items
add column if not exists sold_quantity integer not null default 0;
```

See `SUPABASE_SETUP.md` for the full setup steps.

## Configuration

Supabase settings are stored in `supabase-config.js`:

```js
window.AH_YINN_SUPABASE = {
  enabled: true,
  url: "https://YOUR-PROJECT.supabase.co",
  anonKey: "YOUR-ANON-KEY",
};
```

The anon key is public for browser apps, but Supabase Row Level Security rules protect each user's records.

## Publishing

The app can be published on Netlify as a static site.

Recommended Netlify settings:

- Build command: leave empty
- Publish directory: repo root
- Branch: `main`

After pushing to GitHub, Netlify can deploy automatically from this repository.
