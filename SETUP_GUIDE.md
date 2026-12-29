# Site Tracker v2 — Simple Step-by-Step Setup Guide (₹0/month)

Follow these easy steps once to put **Site Tracker** online so it syncs between your phone and computer. You do **not** need a credit card.

---

## Step 1: Create Your Free Online Database (Supabase)

1. Go to **[supabase.com](https://supabase.com)** and click **Start your project**.
2. Create a **New Project**:
   - **Name**: `site-tracker`
   - **Database Password**: Create a strong password and keep it safe.
   - **Region**: Choose **Mumbai (ap-south-1)**.
   - **Plan**: **Free** (₹0/month — commercial use allowed).
3. Wait ~1–2 minutes until the project status says **Active**.

### Run the database schema & security rules
4. Left menu → **SQL Editor** → **New query**.
5. Open `supabase/schema.sql`, **copy everything**, paste it, and click **Run**.
6. You should see **Success. No rows returned.**

### Verify the max-5-users cap & permissions
7. Click **New query**, paste `supabase/test_rls.sql`, and click **Run**.
   *(Runs inside a transaction and rolls back automatically — leaves zero test data.)*
8. You should see: `ALL V2 PERMISSION & MAX-5-USERS TESTS PASSED!`

### Copy your 2 keys
9. Go to **Project Settings** (gear icon) → **API**.
10. Copy:
    - **Project URL** (`https://...supabase.co`)
    - **`anon` public key** *(never share or paste the `service_role` key!)*

---

## Step 2: Put Site Tracker Online (Cloudflare Pages — Free, Business Use Allowed)

1. Upload this folder to a **Private** GitHub repository called `site-tracker`.
2. Go to **[dash.cloudflare.com](https://dash.cloudflare.com)** → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Pick your private `site-tracker` repo.
4. Enter these settings:
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
5. Under **Environment variables**, add:
   - `VITE_SUPABASE_URL` → your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` → your Supabase `anon` public key
6. Click **Save and Deploy**.

---

## Step 3: Claim Your Admin Login (Slot 1 of 5)

1. Open your live `https://...pages.dev` link.
2. Tap **Create Account** and sign up with your email and password.
3. Because you are the **first user**, you automatically become **Approved Admin (1 / 5)**.
4. Everyone who signs up after you starts as **Pending** (zero database access).

---

## Step 4: Approve Up to 4 More Admins (Hard Limit: 5 Total)

1. Ask a partner/colleague to open your link and tap **Create Account**.
2. Open **Team Access** inside Site Tracker — you'll see **`X / 5 approved`**.
3. Tap **Approve** next to their name.
4. Once **5 / 5** slots are used, **nobody else can be approved** — enforced both on screen and inside Postgres! To add someone new, tap **Block** on an existing user first.

---

## Step 5: Add to Phone Like an App

- **Android (Chrome)**: Open your link → **⋮** → **Add to Home screen**.
- **iPhone (Safari)**: Open your link → **Share** → **Add to Home Screen**.

---

## Step 6: Weekly Backup Habit

- Your **Dashboard** shows **Last backup: DD-MM-YYYY** and reminds you whenever it is older than **7 days**.
- Tap **Backup Now** (or **Reports → Backup All Data**) to download a `.zip` file containing all projects, sections, stages, payments, expenses, and bill photos.
- **Restore Backup** always downloads a safety backup of your current data first and warns you what will be replaced. Older v1 backups automatically convert into **Main Building**.

> **Supabase Free Plan note:** Free projects pause only if nobody opens the app for **7 days straight**. Open Supabase dashboard → click **Restore project** (1 click) to wake it up.
