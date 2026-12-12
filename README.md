# FarmLink Interactive Prototype

Next.js App Router, TypeScript, Tailwind CSS, Lucide icons and scannable demo QR codes. The Buyer, Farmer, and Hub & QC views share a single browser-side state persisted with `localStorage`. The fixture uses a simulated Saturday, 5 December 2026, from the FarmLink technical concept.

## Exact project structure

```text
farmlink-demo/
├── .gitignore
├── .nvmrc
├── README.md
├── package.json
├── postcss.config.mjs
├── tsconfig.json
├── next-env.d.ts
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   ├── manifest.ts
│   └── page.tsx
├── components/
│   ├── buyer.tsx
│   ├── checkout.tsx
│   ├── demo-app.tsx
│   ├── farmer.tsx
│   ├── operations.tsx
│   └── ui.tsx
├── lib/
│   ├── demo.test.ts
│   ├── demo.ts
│   └── seed.ts
└── public/
    ├── icon-192.png
    ├── icon-512.png
    └── produce/
        ├── beans.webp
        ├── chopsuey.webp
        ├── claim.webp
        ├── greens.webp
        ├── hero.webp
        ├── pinakbet.webp
        ├── sinigang.webp
        └── squash.webp
```

`npm install` generates `package-lock.json`. Commit the generated lockfile alongside these files so Vercel can reproduce the install.

## Run and verify locally

Use Node.js 22.18 or later within the 22.x line. Run these from `farmlink-demo`.

```bash
npm install
npm test
npm run build
npm run dev
```

Open [localhost:3000](http://localhost:3000). For the production build, run `npm run start` in place of `npm run dev`. Use `npm run typecheck` for a standalone TypeScript check. No environment variables, paid API keys, database, or remote image hosts are required.

## Deploy with GitHub and Vercel

1. Sign in to GitHub as **KneeKo-Nicos** and create an empty `farmlink-demo` repository. With `package.json` in the repo root, run:

   ```bash
   git init -b main
   git add .
   git commit -m "Build the FarmLink interactive prototype"
   git remote add origin https://github.com/KneeKo-Nicos/farmlink-demo.git
   git push -u origin main
   ```

2. On [Vercel New Project](https://vercel.com/new), choose **Import Git Repository**, select `KneeKo-Nicos/farmlink-demo`, and use the **Next.js** preset. Choose Node.js 22.x if the dashboard asks. Keep the root and build defaults if `package.json` is at the repo root. If you committed the whole `farmlink-demo` folder inside another repo, set the Root Directory to `farmlink-demo`.
3. Deploy, open the deployment URL, and run the walkthrough below. Test with the same browser and origin when switching roles.

## 60-second demo checklist

| Time | Click through |
| --- | --- |
| 0–12 s | **Reset demo data → Marketplace walkthrough**. In **Buyer**, use **Load sample basket** and scroll to the comparison. The hub option is ₱184 including the commute estimate. |
| 12–24 s | **Checkout → Reserve basket and slot → Confirm cash order**. Show the QR pass and the first tracking event. |
| 24–34 s | **Farmer → Pull-sheet**. Show the 250 g sitaw line for Bulacan. Switch the grower to La Trinidad to see the 500 g repolyo line. |
| 34–53 s | **Hub & QC → Close cutoff & start Saturday QC → Approve linked crates & pass QC → Mark ready for pickup → Open scanner**. Load `FL-001`, check simulated cash received, and confirm handover. |
| 53–60 s | **Buyer → My orders**. Show **Completed** and **Pass consumed**. |

For the longer rehearsal, publish an observed farmer lot before cutoff and search for its new code in the Buyer catalog. View a Pinakbet kit’s ingredient breakdown, follow a grower in Digital Suki, and test the QR wallet checkout. After pickup, choose **Report a quality issue**, use the sample defect photo, and open **Hub & QC → Issue review** to compare it with the pre-dispatch logs. Try scanning the same pass twice. Reset into **Saturday packing fixture** to show the 9 kg squash pull balanced against 6.9 kg kit portions, 600 g solo cuts, and 1.5 kg trim. Reset into **Limited-stock fixture**, reserve 250 g of sitaw, and try adding two 150 g kit components against the remaining 250 g.

## Demo assumptions

- Orders, lot allocations, QR tokens, QC, payment events, claims and decisions are simulated. Wallet codes are inert and the scanner accepts a pasted or prefilled code. The app never needs camera or financial credentials.
- The simulated clock begins on Thursday, 3 December. Cutoff caps the checkout hold at 18:00 and advances to Saturday intake. The UI labels future seeded harvests as planned. Actual buyer activity and reset data stay in this browser.
- Integer grams and centavos drive the model. A hold and slot check commit together in a single in-browser operation. This demo cannot serve as a shared stock ledger for independent devices. Its storage listener updates other tabs on the same origin but concurrent multi-device reservations need the PostgreSQL design in the technical paper.
- The comparison uses estimated quotes, travel and active shopping time. The 12% commission is a demo input rule. Food handling and shelf-life values are planning assumptions for the fixture. Product photography and the sample defect are illustrative.
- The app manifest supplies branding for supported install surfaces. The app does not provide an offline service worker.
