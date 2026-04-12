# AG Smart Shares

## Overview

Full-stack fintech super app by **Agrillion Global LLC** (Agricshare Ventures).

**Brand:** AG Smart Shares  
**Tagline:** "Turn daily spending habit to Wealth"  
**Colors:** Green #008751, Black #000000, Gold #D4AF37, White #FFFFFF  
**Style:** Dark trading app (Opay + Binance inspired)

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (Tailwind, Framer Motion, Recharts, React Hook Form)
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Auth**: JWT (bcryptjs + jsonwebtoken)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port auto-assigned)
│   └── smartshares/        # React + Vite frontend (preview at /)
├── lib/
│   ├── db/                 # Drizzle schema + migrations
│   ├── api-spec/           # OpenAPI 3.0 spec + codegen config
│   └── api-client-react/   # Generated React Query hooks
```

## Key Features

### 50-Phase Scarcity Pricing Engine
- 500M public supply split into 50 phases × 10M shares each
- Phase 1: ₦1/share → Phase 50: ₦20,000/share
- Total supply: 1,000,000,000 (1 billion) shares
- See `artifacts/api-server/src/lib/shares.ts`

### AI Demand Auto-Boost Engine
- Dynamic price multiplier based on transaction velocity, 24h volume, unique buyers
- Boost cap: +45% above base price
- Recalculated on every price request
- Endpoint: `GET /api/shares/demand`

### VTU (Airtime & Data) — Provider Hierarchy
- **Primary**: VTU.ng (`VTU_API_KEY` + `VTU_SECRET_KEY`) — tried first for every request
- **Secondary**: Clubkonnect (`CLUBKONNECT_USER_ID` + `CLUBKONNECT_API_KEY`) — auto-fallback if VTU.ng fails
- **Tertiary**: VTPass (`VTPASS_API_KEY` + `VTPASS_SECRET_KEY`) — auto-fallback if Clubkonnect fails
- **Simulated**: if no provider configured (dev/demo mode)
- Plan codes carry provider prefix: `vtu:{id}`, `clk:{plan}` (Clubkonnect), `vtp:{variation_code}` (VTPass)
- 3-10% discount converted to AG Shares automatically
- Amount-based discount tiers: <₦500=3%, ₦500=5%, ₦1k=6%, ₦2k=8%, ₦5k+=10%
- Daily limit: ₦1,000,000 per user

### Bills (Electricity & TV) — Provider Hierarchy
- Chain: VTU.ng → Clubkonnect → VTPass → simulated
- Electricity: VTU.ng uses DISCO short names; Clubkonnect uses IKEDC/EKEDC/etc; VTPass uses serviceIDs
- TV: VTU.ng & VTPass use "dstv"/"gotv"/"startimes"; Clubkonnect uses DSTV/GOTV/STARTIMES
- 5% discount rate → AG Shares; 1% cashback on wallet

### Share Features
- Buy/Sell AG Shares from wallet (5% platform fee)
- Daily mining rewards (rate decreases as supply depletes)
- Fortune Wheel spin rewards
- Referral rewards (5 referrals = 0.1 AG bonus)

### Next of Kin (Legacy)
- Set NOK name, phone, relationship
- Transfer shares to NOK
- DB: `nok_name`, `nok_phone`, `nok_relationship` columns on users table

### Price History
- Every buy transaction records a price snapshot
- Chart displayed on dashboard (refetched every 5s)
- Endpoint: `GET /api/shares/price-history`

### Other Features
- Bill payments (electricity, TV subscriptions)
- Agriculture investments (6 Agrillion farms across Nigeria)
- Leaderboard
- Liquidity pool

## Admin Panel — Separate App (`artifacts/admin`)

Standalone React + Vite admin application at `/admin/`. Completely separate from the user app.

**Login:** Admin-only login (checks `isAdmin` flag); redirects non-admins immediately. Stores token in `localStorage`, injects via `setAuthTokenGetter`.

**Pages:**
- **Dashboard** (`/`): Live platform stats — total users, revenue, transactions, wallet pool, share market state (price, phase progress chart), VTU/Bills totals
- **Users** (`/users`): Full user list with search, pagination, wallet balances, share balances; actions: fund wallet, toggle admin, delete user
- **Transactions** (`/transactions`): All platform transactions filterable by type (deposit, withdraw, airtime, data, bill, share, mining, spin, referral) with pagination
- **Share Market** (`/shares`): Global share state (price, phase, liquidity pool), price-across-phases chart, all share buy/sell history

**Admin API endpoints (all require `isAdmin`):**
- `GET /api/admin/stats` — enriched platform stats
- `GET /api/admin/users` — paginated + searchable user list
- `PUT /api/admin/users/:id` — update name/email/phone/isAdmin
- `POST /api/admin/users/:id/fund` — credit a user's wallet
- `DELETE /api/admin/users/:id` — permanently delete user + all data
- `GET /api/admin/transactions` — all transactions (filterable by type/userId)
- `GET /api/admin/share-transactions` — all share buy/sell transactions
- `GET /api/admin/share-state` — global share state with phase info

**Default admin credentials:** `admin@agsmartshares.com` / `Admin@2025`

## API Routes

- `POST /api/auth/register` - Register (email or phone)
- `POST /api/auth/login` - Login
- `GET /api/auth/profile` - Get profile (auth required)
- `PUT /api/user/next-of-kin` - Update NOK (auth required)
- `POST /api/user/transfer-shares` - Transfer to NOK (auth required)
- `GET /api/shares/price` - Current price + demand metrics
- `GET /api/shares/phases` - All 50 phase prices
- `GET /api/shares/price-history` - Price chart data
- `GET /api/shares/demand` - AI demand engine metrics
- `POST /api/shares/buy` - Buy shares from wallet
- `POST /api/shares/sell` - Sell shares to wallet
- `GET /api/shares/mining/status` - Mining status
- `POST /api/shares/mining/claim` - Claim daily mining reward
- `GET /api/wallet` - Wallet balance
- `POST /api/wallet/fund` - Fund wallet
- `POST /api/wallet/withdraw` - Withdraw
- `POST /api/wallet/transfer` - Transfer to another user
- `POST /api/vtu/airtime` - Buy airtime
- `POST /api/vtu/data` - Buy data bundle
- `GET /api/vtu/data-plans` - Get data plans by network
- `POST /api/bills/electricity` - Pay electricity
- `POST /api/bills/tv` - Pay TV subscription
- `GET /api/referral/stats` - Referral stats
- `POST /api/referral/apply` - Apply referral code
- `GET /api/farms` - List farms
- `POST /api/spin/daily` - Daily spin wheel
- `GET /api/leaderboard` - Top shareholders
- `GET /api/admin/stats` - Platform stats (admin only)
- `GET /api/admin/users` - All users (admin only)

## Database Schema

- `users` — id, name, email, phone, passwordHash, referralCode, referredBy, isAdmin, nokName, nokPhone, nokRelationship
- `wallets` — id, userId, balance, cashback, dailySpent
- `transactions` — id, userId, type, amount, description, status
- `share_balances` — id, userId, shares, miningRewardsEarned, totalEarned, lastMiningClaimedAt
- `share_transactions` — id, userId, type, shares, nairaAmount, sharePrice
- `global_share_state` — id, totalSold, shareDemand
- `price_history` — id, price, demandMultiplier, totalSold, phase, txVelocity, volume24h, recordedAt
- `referrals` — id, referrerId, referredId, status
- `farms` — id, name, location, description, pricePerUnit, totalUnits, availableUnits
- `spins` — id, userId, reward, createdAt

## Constants

- `TOTAL_SUPPLY = 1,000,000,000`
- `PUBLIC_SUPPLY = 500,000,000`
- `PHASE_SIZE = 10,000,000`
- `TOTAL_PHASES = 50`
- `PLATFORM_FEE = 0.05` (5%)
- `DAILY_LIMIT = 1,000,000` (₦1M)
- `REFERRAL_THRESHOLD = 5`
- `REFERRAL_REWARD = 0.1 AG shares`

## Pages (Frontend)

- `/` or `/login` — Login page
- `/register` — Registration with mock OTP
- `/dashboard` — Trading dashboard with live price chart, AI demand card, quick actions
- `/shares` — 50-phase scarcity grid + conversion form
- `/wallet` — Wallet management
- `/telecom` — Airtime & Data (3-10% discount → AG Shares)
- `/bills` — Bill payments
- `/earn` — Mining, Fortune Wheel, Referral, Next of Kin (Legacy tab)
- `/farms` — Agriculture investments
- `/leaderboard` — Top shareholders
- `/admin` — Admin panel

## Important Notes

- JWT stored in localStorage, passed as `Authorization: Bearer <token>`
- All hooks from `@workspace/api-client-react` (generated by Orval)
- Admin hooks: `useAdminGetStats`, `useAdminGetUsers`
- After schema changes: run `pnpm --filter @workspace/db run push`
- After OpenAPI changes: run `pnpm --filter @workspace/api-spec run codegen`
- Logo at `/logo.png` — gold AG crest on dark green background
