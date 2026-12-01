# TIME CROWN — Premium Luxury E-Commerce

React 18 + Vite storefront and admin panel backed by Supabase (PostgreSQL, Auth, Storage), ready for Vercel.

---

## What's included

**Storefront**
- Cinematic hero: admin-uploaded video (muted autoplay), poster image and an optional soundtrack that only plays when the visitor presses the sound button. Visitors with reduced-motion or data-saver settings, or on slow connections, get the poster instead of the video.
- Homepage sections: Featured Categories, New Arrivals, Trending, Best Sellers, Watches, Gadgets, Clothing, Special Offers (banners plus discounted products), Customer Reviews, Newsletter, and a footer with an animated border. Sections animate in as they scroll into view.
- Shop with category and subcategory routes, search, price range, in-stock and on-sale filters, sorting and pagination.
- Product page: gallery with zoom, variants (size, colour and so on, with price adjustments), stock status, discount badge, reviews, related products, cart and wishlist.
- Cart and wishlist: guests' carts are saved in the browser, and a signed-in customer's cart and wishlist sync to the database. Subtotal, discount, delivery and total are calculated automatically.
- Checkout with cash on delivery or bank transfer, then an order confirmation page and order tracking by order number plus email.
- Customer accounts: register, sign in, password reset, profile and order history.

**Admin** (`/admin`, reached through the small gold dot in the footer)
- Dashboard: products, orders, customers, revenue, pending and completed orders, a 30-day revenue chart, orders by status, top sellers and recent activity.
- Products: create, edit and delete; upload several images (validated, with previews and reordering); prices, sale price or discount %; SKU; stock; variants; featured and trending flags; draft, published or archived.
- Categories and subcategories: create, edit, delete, reorder and show/hide.
- Orders: search, filter by status, view details and customer info, update status, cancel (stock is restored automatically), and view status history.
- Reviews: approve, reject or delete. Only approved reviews appear publicly.
- Offers and banners, customers, newsletter subscribers, and store settings (currency, delivery fee, free-delivery threshold, contact details, social links, hero media).

---

## Project structure

```
time-crown/
├── supabase/
│   ├── schema.sql        ← full database: tables, RLS, triggers, RPCs, storage, base categories
│   └── make_admin.sql    ← grants admin rights to your account
├── public/               ← logo, favicon, social preview image, robots.txt
├── src/
│   ├── components/       ← reusable UI (Header, Footer, ProductCard, ImageGallery, home/…)
│   ├── context/          ← Auth, Store (settings + categories), Cart, Wishlist, Toast
│   ├── hooks/            ← useAsync, useDebounce, useInView, useSeo
│   ├── layouts/          ← MainLayout, AdminLayout
│   ├── lib/supabase.js   ← Supabase client (public anon key only)
│   ├── pages/            ← storefront pages + pages/admin/*
│   ├── services/         ← all database calls, grouped by feature
│   ├── styles/           ← global.css, admin.css
│   └── utils/            ← pricing, formatting, validation, slugs, errors
├── index.html            ← SEO + Open Graph metadata
├── vercel.json           ← SPA rewrites, caching, security headers
└── .env.example
```

---

## Setup (about 15 minutes)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com) and create a new project. Pick the region closest to your customers.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql`, and click **Run**.
   This creates every table, the security policies, the two storage buckets (`product-images` and `site-media`), the five main categories with their 17 subcategories, and the default store settings. It doesn't add any fake products, and it's safe to run again.

### 2. Configure authentication
In **Authentication → URL Configuration**:
- **Site URL**: your live domain, e.g. `https://timecrown.vercel.app`
- **Redirect URLs**: add `http://localhost:5173/**` and `https://YOUR-DOMAIN/**`

Email confirmation is on by default, so new customers must click the link in their email before they can sign in. You can change this under **Authentication → Providers → Email**.

### 3. Create your admin account
1. Go to **Authentication → Users → Add user**, enter your email and a strong password, and tick **Auto Confirm User**.
2. Open `supabase/make_admin.sql`, replace `owner@your-domain.com` with that email, and run it in the SQL Editor.

Admin rights live only in the `user_roles` table, and the website has no screen that can grant them. That's deliberate: nobody can make themselves an admin from the browser.

### 4. Run locally
```bash
cp .env.example .env        # then fill in the two values
npm install
npm run dev                 # http://localhost:5173
```
You'll find both values under **Project Settings → API**: the Project URL and the **anon / public** key.
⚠️ Never put the `service_role` key in this project or in Vercel's environment variables.

### 5. Deploy to Vercel
1. Push the folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repo. It detects Vite automatically: the build command is `npm run build` and the output folder is `dist`.
3. Add the environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Deploy, then put the live URL into Supabase's Site URL and Redirect URLs (step 2).

### 6. Add your content
Sign in at `/admin/login`, then:
1. **Settings**: currency, delivery fee, free-delivery threshold, contact details, social links.
2. **Settings → Hero media**: upload the hero video, a poster image and optional background audio.
3. **Products → New product**: add your real catalogue and set each product to **Published**.
4. **Offers & Banners**: promotional blocks for the Special Offers section.

---

## Preparing the hero video

Aim for 10–20 seconds that loop cleanly, under about 8 MB. To compress with [ffmpeg](https://ffmpeg.org):

```bash
# 1080p, no audio track (use a separate soundtrack in Settings for sound)
ffmpeg -i input.mov -vf "scale=-2:1080,fps=30" -c:v libx264 -preset veryfast -crf 26 \
       -pix_fmt yuv420p -movflags +faststart -an hero.mp4

# Poster frame (shown instantly while the video loads)
ffmpeg -i hero.mp4 -ss 00:00:01 -frames:v 1 -vf scale=-2:1080 -q:v 3 hero-poster.jpg
```

Until a video is uploaded, the hero shows a built-in animated watch-dial background, so it never looks empty.

---

## Security model

The browser is never trusted. Every rule is enforced inside the database:

| Rule | Enforced by |
|---|---|
| Who is an admin | `user_roles` table and the `is_admin()` function, used by every policy |
| Customers see only their own profile, cart, wishlist and orders | Row Level Security on each table |
| Only admins can change products, categories, orders, banners and settings | RLS write policies |
| Only admins can upload or delete files | Storage policies on both buckets |
| Order prices, discounts, delivery and stock | `place_order()` recalculates everything from the database. Prices sent by the browser are ignored |
| Overselling | Product and variant rows are locked during checkout, and stock can't go below zero |
| Order totals can't be edited later; cancelled orders can't be reopened | Database triggers |
| Reviews always start as pending | RLS insert check |
| Order lookup without signing in | Requires the order number **and** the email used at checkout |

`/admin` routes are also hidden in the React app, but that's only for convenience. Someone who bypasses it still gets no data and can't change anything.

### What was tested
`schema.sql` was run twice (first install plus a re-run) on PostgreSQL 16, with Supabase's `auth` and `storage` schemas simulated, and these checks passed:
- A signed-out visitor can read the catalogue, but can't read profiles or orders, create products, or post an "approved" review.
- A customer can't make themselves an admin, read or edit another customer's data, create categories, upload files, open the admin stats, or insert an order directly.
- Guest and customer checkout produce correct totals: discounts apply, the delivery fee applies below the threshold, and a tampered price from the browser is ignored. Out-of-stock and missing-variant cases are rejected.
- Cancelling restores stock and sold counts and records the status history. Totals can't be changed, and cancelled orders can't be reopened.

The frontend was compiled and its main pages rendered at desktop and mobile sizes against mock data. Do a real end-to-end run on your own Supabase project before launch: register, place an order, then manage it from the admin panel.

---

## Things to know
- **Payments**: checkout supports cash on delivery and bank transfer, with no card gateway. A gateway such as Stripe, JazzCash or PayFast needs a server-side function, which would be the next step.
- **Emails**: Supabase sends the account emails (confirmation and password reset). Order confirmation emails aren't sent; the admin contacts the customer, and customers can track orders on the site. For production volume, set up custom SMTP under **Project Settings → Auth**.
- **Currency**: defaults to PKR (`en-PK` formatting). Change it under Settings.
- **Adding another admin later**: run `make_admin.sql` again with their email after they've created an account.