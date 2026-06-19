# Supabase Setup

This app works without Supabase while `supabase-config.js` has `enabled: false`.
Turn Supabase on only after finishing these steps.

## 1. Create Supabase Project

1. Go to https://supabase.com
2. Create a project.
3. Save your project password somewhere safe.

## 2. Create Tables and Storage

1. Open your Supabase project.
2. Go to SQL Editor.
3. Copy everything from `supabase-schema.sql`.
4. Run it.

This creates:

- `items` table
- `invoices` table
- private storage bucket `ah-yinn-photos`
- security rules so each logged-in user only sees their own records/photos

## 3. Get API Keys

1. Go to Project Settings.
2. Open API.
3. Copy:
   - Project URL
   - anon public key

## 4. Configure the App

Open `supabase-config.js` and replace the placeholder values:

```js
window.AH_YINN_SUPABASE = {
  enabled: true,
  url: "https://YOUR-PROJECT.supabase.co",
  anonKey: "YOUR-ANON-KEY",
};
```

## 5. Publish Again

Upload the updated app folder to Netlify again.

## 6. Create Mum's Login as Admin

Do not let users register from the app. The app is login-only.

Create users yourself in Supabase:

1. Go to Authentication.
2. Go to Users.
3. Click Add user.
4. Choose Create new user.
5. For email, use this pattern:

```text
username@ah-yinn.local
```

Example:

```text
mum@ah-yinn.local
```

6. Set a password.
7. Turn on Auto Confirm User if Supabase shows that option.
8. Save the user.

In the app, your mum only types:

```text
mum
```

and her password.

The app turns `mum` into `mum@ah-yinn.local` privately for Supabase login.

## Updating an Existing Project for Sales Tracking

If the Supabase project was created before the sales/remaining-stock feature, run this once:

1. Open Supabase.
2. Go to SQL Editor.
3. Copy everything from `supabase-sales-migration.sql`.
4. Run it.

This adds `sold_quantity` to the existing `items` table, so the app can show total quantity, sold quantity, and remaining quantity.
