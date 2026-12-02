# ASTRE store

## 1. Open your store on Windows

1. Extract the ZIP. Open the ASTRE-Store folder that contains package.json in VS Code.
2. Install Node.js 24 LTS for Windows if you do not already have it. Download the Windows installer from https://nodejs.org/en/download.
3. In Windows File Explorer, double-click Start-ASTRE.bat. On the first run it downloads two packages and creates a local database. Keep that window open while you use the store.
4. Open http://localhost:3000 in your browser. Click Shop, choose a piece, select its color and size, then add it to your bag.
5. Open http://localhost:3000/admin/ in a second tab. Use the local password printed in the terminal window.

You can also type these two commands in the VS Code terminal from the project folder:

    npm ci --include=dev
    npm start

The page, cart, checkout and admin use this running server. Opening public/index.html directly or with VS Code Live Server bypasses it. Press Ctrl+C in the terminal when finished. Run Start-ASTRE.bat again to reopen it. Your local catalog, orders, uploaded images and local admin password are saved in .astre-local. Local orders stay on your computer.

## 2. Try one order

The local preview has sample prices in Bangladeshi taka, S–XL size options, four units per size/color and example delivery fees of ৳70 inside Dhaka and ৳130 outside Dhaka. These values are for testing. Use made-up customer details in local checkout.

1. Add an item to your bag and select Continue to checkout.
2. Enter your test customer details and a Bangladesh-format mobile number. Choose a delivery area and place the test order.
3. In Admin → Orders, refresh to see the order, its reference and the amount due.
4. Confirm the order, mark it shipped, then delivered. Use Record cash collected when cash has been received. Cancelling a placed or confirmed order restores its units to inventory.

## 3. Manage products

In Admin → Products choose Add product, or Edit an existing item. Enter a name, description, category, collection, price and measurements. Enter a new category or collection in its field to create that grouping. The shop filters use the groupings of published items. The homepage winter and polo links use the collection names Winter Collection and Signature Polos.

Upload a main image and optionally a second image. Add one row for every color and size you sell, with its own stock. Each row can have a color-specific image. Use a consistent image for all sizes of a given color. Use JPG, PNG or WebP under 2 MB per image. Photos uploaded through admin are saved in the database. The supplied campaign photos are in public/assets.

Set stock to zero to show a sold-out size. Clear Publish in the store and save to take an item out of the catalog. Keep the size/color labels of existing rows to preserve order records. Add a new row for a new combination.

## 4. Prepare the live database

Do this when you are ready to upload. The local and live stores have separate databases and passwords. Use the live admin for real inventory. Local edits and test orders do not automatically transfer.

1. Create a Supabase project. Save your database password.
2. Open database/schema.sql from this package in VS Code. Copy its entire contents into Supabase → SQL Editor → New query. Run it once.
3. It creates the three supplied product styles as drafts with zero price and stock. The seed includes suggested S–XL variants. The live fees start unset.
4. In Supabase, choose Connect and copy the PostgreSQL connection string for the transaction pooler. It normally uses port 6543. Substitute your database password for the placeholder. URL-encode special characters in the password. Keep this connection string private.
5. The project uses a private database schema called astre. Your application server connects to it directly. It handles admin sessions and stores uploaded images there. You only need the database connection and an admin password for this version.

Supabase connection guide: https://supabase.com/docs/guides/database/connecting-to-postgres

## 5. Upload to GitHub and Vercel

1. Extract a fresh copy of this ZIP to a separate folder for uploading. This gives you a clean source package. Upload the contents of ASTRE-Store so that package.json, vercel.json, api, database, public and server sit at the repository root together. Keep package-lock.json and .gitignore. Exclude node_modules, dist, .astre-local and any private environment files. You can keep the old starter as a separate repository or replace its source with this project.
2. In Vercel, import your GitHub repository. Set the root directory to the folder containing package.json. Select the Other framework preset if prompted. The included vercel.json runs npm run build and serves dist. Node.js 24.x is set in package.json.
3. In the project's environment variables, add DATABASE_URL with your private pooler URL and ADMIN_PASSWORD with a unique random password of at least 14 characters. These values belong in Vercel's server settings. Keep them out of the code, GitHub files and browser JavaScript.
4. Deploy. If you changed environment variables after deploying, redeploy. Use the Vercel site address followed by /admin/ to sign in with your live admin password.
5. Under Delivery, enter and save both of your real delivery charges. Under Products, check the photos, price, size guide and stock of each item. Publish when ready. The hero and lookbook are editorial images and appear even while products are drafts.
6. Test the complete order flow. You can place and cancel one test order before shipping to verify inventory and record keeping. Add your own domain in Vercel → Project → Settings → Domains, then apply the DNS values Vercel shows at your DNS provider.

Vercel reserves Hobby for noncommercial use. Select a plan suitable for the live ASTRE business. Hosting, domain and database charges are handled through your own providers.

Vercel custom domains: https://vercel.com/docs/domains/working-with-domains/add-a-domain
Vercel plans: https://vercel.com/pricing
Vercel terms: https://vercel.com/legal/terms

## Project files

- public/index.html, public/style.css and public/shop.js — storefront, product pages, lookbook, bag and cash-on-delivery checkout.
- public/admin/ — admin sign-in, products, image uploads, variant stock, orders and delivery settings.
- public/assets/ — your supplied logo, four campaign photos, and five winter product photos.
- server/service.js — validates product and order data, reserves stock, calculates totals, handles admin sessions and serves uploaded images.
- api/store.js and server/db.js — Vercel server function and live PostgreSQL connection.
- database/schema.sql — live tables and starter draft products.
- server/local.js — local database and preview server.

Checkout currently offers cash on delivery. Online payment integration is a future addition. The catalog descriptions are based on the supplied images. Confirm product details and measurements in admin before launch.
