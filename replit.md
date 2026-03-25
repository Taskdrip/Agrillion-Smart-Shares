# SmartShares AG

## Overview

Full-stack fintech super app MVP by Agrillion Global / Agricshare Ventures.

**Tagline:** Turn Airtime and Data Discounts into Agriculture Share Ownership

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
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
└── attached_assets/        # SmartShares AG logo
```

## Brand Colors

- Green: `#0B8F3C` (primary)
- White: `#FFFFFF`
- Black: `#121212` (dark bg)
- Gold: `#D4AF37` (financial numbers)

## Features

### Authentication
- Email or phone number login/register
- JWT tokens, 7-day expiry
- Referral code on registration

### Wallet System
- Fund, withdraw, transfer
- ₦1,000,000 daily spending limit
- Cashback tracking

### Telecom (VTU)
- MTN, Airtel, GLO, 9mobile airtime & data
- 1% discount → converted to AG Shares
- 0.5% cashback
- Pay with AG Shares option

### AG Share Engine
- Total Supply: 1,000,000,000 shares
- Scarcity pricing tiers (₦1 → ₦1,000)
- 5% platform fee on conversions
- Uses "conversion" terminology

### Mining System
- Daily claimable rewards based on remaining supply
- 24-hour cooldown

### Referral System
- Unique referral codes
- 5 referrals = 0.1 AG reward

### Daily Spin Wheel
- Prizes: naira, shares, cashback
- 24-hour cooldown
- Streak tracking

### Bill Payments
- Electricity (multiple DISCOs)
- TV (DStv, GOtv, StarTimes)
- Discount + cashback + shares on all payments

### Agriculture Portfolio
- Agricshare Ventures farm cards
- 6 seeded farms across Nigeria

### Admin Panel
- User management table
- Platform stats dashboard
- Only visible to admin users

### Liquidity Pool
- Users can contribute naira
- Shows pool balance, demand, stability

## Database Tables

- `users` - User accounts
- `wallets` - Wallet balances
- `transactions` - Transaction history
- `share_balances` - AG Share balances per user
- `share_transactions` - Share conversion history
- `global_share_state` - Platform-wide share tracking
- `referrals` - Referral relationships
- `farms` - Agricshare Ventures farms
- `spins` - Spin wheel history

## API Integrations

### Flutterwave (Payments)
- Mock mode when keys not set
- Webhook endpoint: `POST /api/payments/flutterwave/webhook`

### VTU (Airtime/Data)
- Mock mode (simulated successful transactions)
- Extend with real VTU provider credentials

## Environment Variables Required

- `DATABASE_URL` - Auto-provisioned by Replit
- `JWT_SECRET` - Set for security (defaults to dev secret)
- `FLW_PUBLIC_KEY` - Flutterwave public key
- `FLW_SECRET_KEY` - Flutterwave secret key
- `FLW_ENCRYPTION_KEY` - Flutterwave encryption key
- `VTU_API_KEY` - VTU provider API key
- `VTU_SECRET_KEY` - VTU provider secret
- `VTU_BASE_URL` - VTU provider base URL

## API Codegen

After changing `lib/api-spec/openapi.yaml`, run:
```bash
pnpm --filter @workspace/api-spec run codegen
```

## Development Commands

```bash
# Start frontend
pnpm --filter @workspace/smartshares run dev

# Start API server
pnpm --filter @workspace/api-server run dev

# Push DB schema
pnpm --filter @workspace/db run push

# Run codegen
pnpm --filter @workspace/api-spec run codegen
```
