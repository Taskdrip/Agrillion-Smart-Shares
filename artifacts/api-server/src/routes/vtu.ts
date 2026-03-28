import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, shareBalancesTable, globalShareStateTable, shareTransactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getTransactionBonusRate, getVtuDiscount, CASHBACK_RATE, DAILY_LIMIT } from "../lib/shares.js";

const router = Router();

// ─── VTpass configuration ────────────────────────────────────────────────────
const VTPASS_API_KEY = process.env.VTPASS_API_KEY || "";
const VTPASS_SECRET_KEY = process.env.VTPASS_SECRET_KEY || "";
const VTPASS_BASE_URL =
  process.env.VTPASS_ENV === "production"
    ? "https://vtpass.com/api"
    : "https://sandbox.vtpass.com/api";

const VTPASS_ENABLED = Boolean(VTPASS_API_KEY && VTPASS_SECRET_KEY);

// Network → VTpass service ID mappings
const AIRTIME_SERVICE: Record<string, string> = {
  mtn: "mtn",
  airtel: "airtel",
  glo: "glo",
  "9mobile": "etisalat",
};

const DATA_SERVICE: Record<string, string> = {
  mtn: "mtn-data",
  airtel: "airtel-data",
  glo: "glo-data",
  "9mobile": "etisalat-data",
};

// ─── Fallback plans (used when VTpass keys are not configured) ───────────────
const FALLBACK_PLANS: Record<string, Array<{ code: string; name: string; amount: number; validity: string }>> = {
  mtn: [
    { code: "mtn-100mb-1d", name: "100MB", amount: 100, validity: "1 day" },
    { code: "mtn-500mb-7d", name: "500MB", amount: 300, validity: "7 days" },
    { code: "mtn-1gb-30d", name: "1GB", amount: 500, validity: "30 days" },
    { code: "mtn-2gb-30d", name: "2GB", amount: 900, validity: "30 days" },
    { code: "mtn-5gb-30d", name: "5GB", amount: 1500, validity: "30 days" },
    { code: "mtn-10gb-30d", name: "10GB", amount: 2500, validity: "30 days" },
  ],
  airtel: [
    { code: "airtel-100mb-1d", name: "100MB", amount: 100, validity: "1 day" },
    { code: "airtel-500mb-7d", name: "500MB", amount: 300, validity: "7 days" },
    { code: "airtel-1gb-30d", name: "1GB", amount: 500, validity: "30 days" },
    { code: "airtel-2gb-30d", name: "2GB", amount: 900, validity: "30 days" },
    { code: "airtel-5gb-30d", name: "5GB", amount: 1500, validity: "30 days" },
  ],
  glo: [
    { code: "glo-200mb-7d", name: "200MB", amount: 200, validity: "7 days" },
    { code: "glo-1gb-30d", name: "1GB", amount: 500, validity: "30 days" },
    { code: "glo-2gb-30d", name: "2GB", amount: 800, validity: "30 days" },
    { code: "glo-5gb-30d", name: "5GB", amount: 1500, validity: "30 days" },
  ],
  "9mobile": [
    { code: "9mobile-100mb-1d", name: "100MB", amount: 100, validity: "1 day" },
    { code: "9mobile-1gb-30d", name: "1GB", amount: 500, validity: "30 days" },
    { code: "9mobile-2gb-30d", name: "2GB", amount: 1000, validity: "30 days" },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generateRequestId(): string {
  const now = new Date();
  const ts = now.toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${ts}${rand}`;
}

async function vtpassGet(path: string) {
  const res = await fetch(`${VTPASS_BASE_URL}${path}`, {
    headers: { "api-key": VTPASS_API_KEY },
    signal: AbortSignal.timeout(15000),
  });
  return res.json() as Promise<any>;
}

async function vtpassPost(body: Record<string, any>) {
  const res = await fetch(`${VTPASS_BASE_URL}/pay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": VTPASS_API_KEY,
      "secret-key": VTPASS_SECRET_KEY,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  return res.json() as Promise<any>;
}

async function fetchVtpassPlans(serviceID: string) {
  try {
    const data = await vtpassGet(`/service-variations?serviceID=${serviceID}`);
    const variations = data?.content?.variations || [];
    return variations.map((v: any) => ({
      code: v.variation_code,
      name: v.name,
      amount: parseFloat(v.variation_amount),
      validity: extractValidity(v.name),
    }));
  } catch {
    return null;
  }
}

function extractValidity(name: string): string {
  const m = name.match(/(\d+\s*(?:day|week|month|hr|hour)s?)/i);
  return m ? m[1] : "30 days";
}

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

// ─── Core purchase processor ──────────────────────────────────────────────────
async function processVtuPurchase(
  userId: number,
  amount: number,
  type: string,
  description: string,
  payWithShares: boolean,
  vtpassPayload: { serviceID: string; billersCode: string; variation_code?: string } | null
) {
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
  if (wallets.length === 0) throw new Error("Wallet not found");
  const wallet = wallets[0];
  const balance = parseFloat(wallet.balance as string);
  const dailySpent = parseFloat(wallet.dailySpent as string);
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const sharePrice = getSharePrice(totalSold);
  const discountRate = getVtuDiscount(amount);
  const discount = amount * discountRate;
  const cashback = amount * CASHBACK_RATE;
  const sharesEarned = discount / sharePrice;
  let newBalance = balance;

  // ── 1. Debit wallet ──────────────────────────────────────────────────────
  if (payWithShares) {
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (shareBalances.length === 0) throw new Error("Share balance not found");
    const shares = parseFloat(shareBalances[0].shares as string);
    const sharesNeeded = amount / sharePrice;
    if (shares < sharesNeeded) throw new Error("Insufficient AG Shares");
    await db.update(shareBalancesTable).set({ shares: String(shares - sharesNeeded) }).where(eq(shareBalancesTable.userId, userId));
  } else {
    if (balance < amount) throw new Error("Insufficient wallet balance");
    if (dailySpent + amount > DAILY_LIMIT) throw new Error(`Daily limit of ₦${DAILY_LIMIT.toLocaleString()} exceeded`);
    newBalance = balance - amount;
    await db.update(walletsTable).set({
      balance: String(newBalance),
      cashback: String(parseFloat(wallet.cashback as string) + cashback),
      dailySpent: String(dailySpent + amount),
    }).where(eq(walletsTable.userId, userId));
  }

  // ── 2. Call VTpass (if configured and payload provided) ──────────────────
  if (VTPASS_ENABLED && vtpassPayload) {
    const requestId = generateRequestId();
    const payload: Record<string, any> = {
      request_id: requestId,
      serviceID: vtpassPayload.serviceID,
      billersCode: vtpassPayload.billersCode,
      phone: vtpassPayload.billersCode,
    };
    if (vtpassPayload.variation_code) {
      payload.variation_code = vtpassPayload.variation_code;
    } else {
      payload.amount = amount;
    }

    let vtpassResult: any;
    try {
      vtpassResult = await vtpassPost(payload);
    } catch (err) {
      // Network error — refund wallet
      if (!payWithShares) {
        await db.update(walletsTable).set({
          balance: String(balance),
          dailySpent: String(dailySpent),
        }).where(eq(walletsTable.userId, userId));
      }
      throw new Error("VTpass service unavailable. Your wallet has been refunded.");
    }

    if (vtpassResult?.code !== "000") {
      // VTpass rejected — refund wallet
      if (!payWithShares) {
        await db.update(walletsTable).set({
          balance: String(balance),
          dailySpent: String(dailySpent),
        }).where(eq(walletsTable.userId, userId));
      }
      const errMsg = vtpassResult?.response_description || "Transaction declined by network";
      throw new Error(`${errMsg}. Your wallet has been refunded.`);
    }
  }

  // ── 3. Credit discount shares ────────────────────────────────────────────
  const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  if (shareBalances.length > 0) {
    await db.update(shareBalancesTable).set({
      shares: String(parseFloat(shareBalances[0].shares as string) + sharesEarned),
      totalEarned: String(parseFloat(shareBalances[0].totalEarned as string) + sharesEarned),
    }).where(eq(shareBalancesTable.userId, userId));
    await db.insert(shareTransactionsTable).values({
      userId, type: "earn", shares: String(sharesEarned),
      nairaAmount: String(discount), sharePrice: String(sharePrice),
    });
  }

  const newTotalSold = totalSold + sharesEarned;
  await db.update(globalShareStateTable).set({
    totalSold: String(newTotalSold),
    shareDemand: String(parseFloat(globalState.shareDemand as string) + amount),
  }).where(eq(globalShareStateTable.id, globalState.id));

  await db.insert(transactionsTable).values({
    userId, type, amount: String(amount), description, status: "success",
  });

  // ── 4. Credit transaction bonus ──────────────────────────────────────────
  const bonusRate = getTransactionBonusRate(newTotalSold);
  const bonusNaira = amount * bonusRate;
  const bonusShares = bonusRate > 0 ? bonusNaira / sharePrice : 0;
  if (bonusShares > 0) {
    const latestBalance = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (latestBalance.length > 0) {
      await db.update(shareBalancesTable).set({
        shares: String(parseFloat(latestBalance[0].shares as string) + bonusShares),
        totalEarned: String(parseFloat(latestBalance[0].totalEarned as string) + bonusShares),
      }).where(eq(shareBalancesTable.userId, userId));
      await db.update(globalShareStateTable).set({ totalSold: String(newTotalSold + bonusShares) })
        .where(eq(globalShareStateTable.id, globalState.id));
      await db.insert(shareTransactionsTable).values({
        userId, type: "earn", shares: String(bonusShares),
        nairaAmount: String(bonusNaira), sharePrice: String(sharePrice),
      });
    }
  }

  const updatedBalance = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  return {
    success: true,
    message: `${description} successful!`,
    discount,
    discountRate,
    discountPercent: Math.round(discountRate * 100),
    cashback,
    sharesEarned,
    bonusShares,
    bonusRate,
    newWalletBalance: newBalance,
    newShareBalance: updatedBalance.length > 0 ? parseFloat(updatedBalance[0].shares as string) : 0,
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// GET /vtu/data-plans?network=mtn  (keeps backward compatibility)
router.get("/data-plans", async (req, res) => {
  const network = (req.query.network as string) || "mtn";
  const serviceID = DATA_SERVICE[network] || "mtn-data";

  if (VTPASS_ENABLED) {
    const plans = await fetchVtpassPlans(serviceID);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtpass" });
      return;
    }
  }
  res.json({ plans: FALLBACK_PLANS[network] || [], source: "local" });
});

// GET /vtu/plans/:serviceID  (direct VTpass serviceID lookup)
router.get("/plans/:serviceID", async (req, res) => {
  const { serviceID } = req.params;
  if (VTPASS_ENABLED) {
    const plans = await fetchVtpassPlans(serviceID);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtpass" });
      return;
    }
  }
  // Reverse-look up local plans by serviceID
  const networkKey = Object.entries(DATA_SERVICE).find(([, v]) => v === serviceID)?.[0] || "";
  res.json({ plans: FALLBACK_PLANS[networkKey] || [], source: "local" });
});

// POST /vtu/airtime
router.post("/airtime", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { network, phone, amount, payWithShares } = req.body;
    if (!network || !phone || !amount) {
      res.status(400).json({ error: "network, phone, and amount are required" });
      return;
    }
    if (amount < 50 || amount > 50000) {
      res.status(400).json({ error: "Amount must be between ₦50 and ₦50,000" });
      return;
    }
    const serviceID = AIRTIME_SERVICE[network] || network;
    const result = await processVtuPurchase(
      req.userId!,
      amount,
      "airtime",
      `${network.toUpperCase()} airtime of ₦${Number(amount).toLocaleString()} to ${phone}`,
      payWithShares || false,
      { serviceID, billersCode: phone }
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Buy airtime failed");
    res.status(400).json({ error: err.message || "Failed to buy airtime" });
  }
});

// POST /vtu/data
router.post("/data", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { network, phone, planCode, amount, payWithShares } = req.body;
    if (!network || !phone || !planCode || !amount) {
      res.status(400).json({ error: "network, phone, planCode, and amount are required" });
      return;
    }
    const serviceID = DATA_SERVICE[network] || `${network}-data`;
    const result = await processVtuPurchase(
      req.userId!,
      amount,
      "data",
      `${network.toUpperCase()} ${amount >= 1000 ? (amount / 1000).toFixed(0) + "GB" : amount + "MB"} data bundle to ${phone}`,
      payWithShares || false,
      { serviceID, billersCode: phone, variation_code: planCode }
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Buy data failed");
    res.status(400).json({ error: err.message || "Failed to buy data" });
  }
});

// POST /vtu/purchase  (universal endpoint)
router.post("/purchase", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { network, phone, serviceID: rawServiceID, variation_code, amount, payWithShares } = req.body;
    if (!phone || !amount) {
      res.status(400).json({ error: "phone and amount are required" });
      return;
    }
    const isData = Boolean(variation_code);
    const serviceID = rawServiceID || (isData ? DATA_SERVICE[network] : AIRTIME_SERVICE[network]) || network;
    const net = network || Object.entries({ ...DATA_SERVICE, ...AIRTIME_SERVICE }).find(([, v]) => v === serviceID)?.[0] || serviceID;
    const type = isData ? "data" : "airtime";
    const desc = isData
      ? `${net.toUpperCase()} data bundle to ${phone}`
      : `${net.toUpperCase()} airtime of ₦${Number(amount).toLocaleString()} to ${phone}`;
    const result = await processVtuPurchase(
      req.userId!,
      amount,
      type,
      desc,
      payWithShares || false,
      { serviceID, billersCode: phone, ...(isData ? { variation_code } : {}) }
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Purchase failed");
    res.status(400).json({ error: err.message || "Purchase failed" });
  }
});

export default router;
