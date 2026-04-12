import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, shareBalancesTable, globalShareStateTable, shareTransactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getTransactionBonusRate, DISCOUNT_RATE, CASHBACK_RATE, DAILY_LIMIT } from "../lib/shares.js";

const router = Router();

// ─── VTU.ng — PRIMARY provider ────────────────────────────────────────────────
const VTU_API_KEY    = process.env.VTU_API_KEY    || "";
const VTU_SECRET_KEY = process.env.VTU_SECRET_KEY || "";
const VTU_BASE_URL   = "https://api.vtu.ng";
const VTU_ENABLED    = Boolean(VTU_API_KEY && VTU_SECRET_KEY);

// ─── Clubkonnect — SECONDARY provider ─────────────────────────────────────────
const CK_BASE_URL = "https://www.clubkonnect.com/API";
const CK_USER_ID  = process.env.CLUBKONNECT_USER_ID || "";
const CK_API_KEY  = process.env.CLUBKONNECT_API_KEY || "";
const CK_ENABLED  = Boolean(CK_USER_ID && CK_API_KEY);

// DISCO codes supported by Clubkonnect
const CK_DISCO: Record<string, string> = {
  ikedc: "IKEDC", ekedc: "EKEDC", "eko-electric": "EKEDC",
  ibedc: "IBEDC", "ibadan-electric": "IBEDC",
  aedc:  "AEDC",  "abuja-electric": "AEDC",
  phed:  "PHEDC", "portharcourt-electric": "PHEDC",
  eedc:  "EEDC",  "enugu-electric": "EEDC",
  kedco: "KEDCO", "kaduna-electric": "KEDCO",
  "kano-electric":  "KANO",
  "jos-electric":   "JOS",
  "benin-electric":  "BEDC",
};
// TV provider codes for Clubkonnect
const CK_TV: Record<string, string> = {
  dstv:      "DSTV",
  gotv:      "GOTV",
  startimes: "STARTIMES",
};

// ─── VTPass — BACKUP provider ─────────────────────────────────────────────────
const VTPASS_API_KEY    = process.env.VTPASS_API_KEY    || "";
const VTPASS_SECRET_KEY = process.env.VTPASS_SECRET_KEY || "";
const VTPASS_BASE_URL   =
  process.env.VTPASS_ENV === "production"
    ? "https://vtpass.com/api"
    : "https://sandbox.vtpass.com/api";
const VTPASS_ENABLED = Boolean(VTPASS_API_KEY && VTPASS_SECRET_KEY);

// ─── DISCO mappings ───────────────────────────────────────────────────────────
// VTPass serviceID → { vtuName (for VTU.ng), vtpassID }
const DISCO_MAP: Record<string, { vtuName: string; vtpassID: string }> = {
  "ikedc":         { vtuName: "IKEDC",  vtpassID: "ikeja-electric" },
  "ekedc":         { vtuName: "EKEDC",  vtpassID: "eko-electric" },
  "ibedc":         { vtuName: "IBEDC",  vtpassID: "ibadan-electric" },
  "aedc":          { vtuName: "AEDC",   vtpassID: "abuja-electric" },
  "phed":          { vtuName: "PHED",   vtpassID: "portharcourt-electric" },
  "eedc":          { vtuName: "EEDC",   vtpassID: "enugu-electric" },
  "kedco":         { vtuName: "KEDCO",  vtpassID: "kaduna-electric" },
  "kano-electric": { vtuName: "KANO",   vtpassID: "kano-electric" },
  "jos-electric":  { vtuName: "JED",    vtpassID: "jos-electric" },
  "benin-electric":{ vtuName: "BEDC",   vtpassID: "benin-electric" },
  // Allow VTPass serviceIDs to pass through directly
  "ikeja-electric":     { vtuName: "IKEDC", vtpassID: "ikeja-electric" },
  "eko-electric":       { vtuName: "EKEDC", vtpassID: "eko-electric" },
  "ibadan-electric":    { vtuName: "IBEDC", vtpassID: "ibadan-electric" },
  "abuja-electric":     { vtuName: "AEDC",  vtpassID: "abuja-electric" },
  "portharcourt-electric": { vtuName: "PHED", vtpassID: "portharcourt-electric" },
  "enugu-electric":     { vtuName: "EEDC",  vtpassID: "enugu-electric" },
  "kaduna-electric":    { vtuName: "KEDCO", vtpassID: "kaduna-electric" },
};

// TV provider mappings
const TV_MAP: Record<string, { vtuName: string; vtpassID: string }> = {
  dstv:      { vtuName: "dstv",      vtpassID: "dstv" },
  gotv:      { vtuName: "gotv",      vtpassID: "gotv" },
  startimes: { vtuName: "startimes", vtpassID: "startimes" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function ckGet(endpoint: string, params: Record<string, string>) {
  const qs = new URLSearchParams({ UserID: CK_USER_ID, APIKey: CK_API_KEY, ...params });
  const url = `${CK_BASE_URL}/${endpoint}?${qs}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  const text = await res.text();
  if (text.trim().startsWith("<!")) throw new Error("Clubkonnect returned HTML (blocked)");
  return JSON.parse(text);
}

function isCkSuccess(data: any): boolean {
  if (!data) return false;
  const s = (data.status ?? "").toString().toLowerCase();
  return s === "successful" || s === "success" || s === "true" || data.status === true;
}

function generateRequestId(): string {
  const ts   = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${ts}${rand}`;
}

function isVtuSuccess(data: any): boolean {
  if (!data) return false;
  const status = (data.status ?? "").toString().toLowerCase();
  return (
    status === "success" ||
    status === "true" ||
    data.status === true ||
    (data.code ?? "").toString().toLowerCase() === "success"
  );
}

async function vtuPost(path: string, body: Record<string, any>) {
  const res = await fetch(`${VTU_BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization:  `Bearer ${VTU_SECRET_KEY}`,
    },
    body: JSON.stringify({ api_key: VTU_API_KEY, ...body }),
    signal: AbortSignal.timeout(30000),
  });
  return res.json() as Promise<any>;
}

async function vtpassPost(body: Record<string, any>) {
  const res = await fetch(`${VTPASS_BASE_URL}/pay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key":    VTPASS_API_KEY,
      "secret-key": VTPASS_SECRET_KEY,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  return res.json() as Promise<any>;
}

// ─── Unified electricity API call ─────────────────────────────────────────────
async function callExternalElectricity(
  disco: string,
  meterNumber: string,
  amount: number,
  meterType: string,   // "prepaid" | "postpaid"
): Promise<string> {
  const mapping    = DISCO_MAP[disco.toLowerCase()] || { vtuName: disco.toUpperCase(), vtpassID: disco };
  const typeCapped = meterType.charAt(0).toUpperCase() + meterType.slice(1).toLowerCase();

  // 1 — VTU.ng (primary)
  if (VTU_ENABLED) {
    try {
      const data = await vtuPost("/api/electricity", {
        meter_number: meterNumber,
        DiscoName:    `${mapping.vtuName} ${typeCapped}`,
        amount,
        MeterType:    typeCapped,
      });
      if (isVtuSuccess(data)) return "vtu";
      console.warn("[VTU] Electricity failed:", data?.description || data?.message || data);
    } catch (err) {
      console.warn("[VTU] Electricity network error, falling back to Clubkonnect:", err);
    }
  }

  // 2 — Clubkonnect (secondary)
  if (CK_ENABLED) {
    try {
      const ckDisco = CK_DISCO[disco.toLowerCase()] || disco.toUpperCase();
      const data = await ckGet("electricity.asp", {
        ElectricDisco: ckDisco,
        MeterNumber:   meterNumber,
        MeterType:     meterType.toLowerCase(),
        Amount:        String(amount),
        RequestID:     generateRequestId(),
      });
      if (isCkSuccess(data)) return "clubkonnect";
      console.warn("[CK] Electricity failed:", data?.message || JSON.stringify(data));
    } catch (err) {
      console.warn("[CK] Electricity error, falling back to VTPass:", err);
    }
  }

  // 3 — VTPass (backup)
  if (VTPASS_ENABLED) {
    const variationCode = meterType.toLowerCase() === "prepaid" ? "prepaid" : "postpaid";
    const data = await vtpassPost({
      request_id:     generateRequestId(),
      serviceID:      mapping.vtpassID,
      billersCode:    meterNumber,
      variation_code: variationCode,
      amount,
      phone:          meterNumber,
    });
    if (data?.code === "000") return "vtpass";
    throw new Error(data?.response_description || "Electricity payment declined");
  }

  // 4 — Simulated (dev/demo — token generated locally)
  return "simulated";
}

// ─── Unified TV API call ───────────────────────────────────────────────────────
async function callExternalTv(
  provider: string,
  smartcard: string,
  planCode: string,
  amount: number,
): Promise<string> {
  const mapping = TV_MAP[provider.toLowerCase()] || { vtuName: provider, vtpassID: provider };

  // 1 — VTU.ng (primary)
  if (VTU_ENABLED) {
    try {
      const data = await vtuPost("/api/cabletv", {
        smart_card_number: smartcard,
        CableName:         mapping.vtuName,
        CablePlan:         planCode,
        amount,
      });
      if (isVtuSuccess(data)) return "vtu";
      console.warn("[VTU] TV failed:", data?.description || data?.message || data);
    } catch (err) {
      console.warn("[VTU] TV network error, falling back to Clubkonnect:", err);
    }
  }

  // 2 — Clubkonnect (secondary)
  if (CK_ENABLED) {
    try {
      const ckProvider = CK_TV[provider.toLowerCase()] || provider.toUpperCase();
      const data = await ckGet("cabletv.asp", {
        SmartCardNo: smartcard,
        CableTV:     ckProvider,
        Package:     planCode,
        RequestID:   generateRequestId(),
      });
      if (isCkSuccess(data)) return "clubkonnect";
      console.warn("[CK] TV failed:", data?.message || JSON.stringify(data));
    } catch (err) {
      console.warn("[CK] TV error, falling back to VTPass:", err);
    }
  }

  // 3 — VTPass (backup)
  if (VTPASS_ENABLED) {
    const data = await vtpassPost({
      request_id:     generateRequestId(),
      serviceID:      mapping.vtpassID,
      billersCode:    smartcard,
      variation_code: planCode,
      amount,
      phone:          smartcard,
    });
    if (data?.code === "000") return "vtpass";
    throw new Error(data?.response_description || "TV subscription declined");
  }

  // 4 — Simulated
  return "simulated";
}

// ─── Global state helper ──────────────────────────────────────────────────────
async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

// ─── Core bill payment processor ─────────────────────────────────────────────
async function processBillPayment(
  userId: number,
  amount: number,
  type: string,
  description: string,
  payWithShares: boolean,
  externalCall: () => Promise<string>,
) {
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
  if (wallets.length === 0) throw new Error("Wallet not found");
  const wallet      = wallets[0];
  const balance     = parseFloat(wallet.balance as string);
  const globalState = await getGlobalState();
  const totalSold   = parseFloat(globalState.totalSold as string);
  const sharePrice  = getSharePrice(totalSold);
  const discount    = amount * DISCOUNT_RATE;
  const cashback    = amount * CASHBACK_RATE;
  const sharesEarned = discount / sharePrice;
  let newBalance    = balance;

  // ── 1. Debit ──────────────────────────────────────────────────────────────
  if (payWithShares) {
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (!shareBalances.length) throw new Error("Share balance not found");
    const shares = parseFloat(shareBalances[0].shares as string);
    const sharesNeeded = amount / sharePrice;
    if (shares < sharesNeeded) throw new Error("Insufficient AG Shares");
    await db.update(shareBalancesTable)
      .set({ shares: String(shares - sharesNeeded) })
      .where(eq(shareBalancesTable.userId, userId));
  } else {
    if (balance < amount) throw new Error("Insufficient balance");
    if (parseFloat(wallet.dailySpent as string) + amount > DAILY_LIMIT) {
      throw new Error(`Daily limit of ₦${DAILY_LIMIT.toLocaleString()} exceeded`);
    }
    newBalance = balance - amount;
    await db.update(walletsTable).set({
      balance:    String(newBalance),
      cashback:   String(parseFloat(wallet.cashback as string) + cashback),
      dailySpent: String(parseFloat(wallet.dailySpent as string) + amount),
    }).where(eq(walletsTable.userId, userId));
  }

  // ── 2. Call external API (VTU.ng → VTPass fallback) ──────────────────────
  let provider = "simulated";
  try {
    provider = await externalCall();
  } catch (apiErr: any) {
    // Refund on failure
    if (!payWithShares) {
      await db.update(walletsTable).set({
        balance:    String(balance),
        dailySpent: String(parseFloat(wallet.dailySpent as string)),
      }).where(eq(walletsTable.userId, userId));
    }
    throw new Error(apiErr.message || "Service unavailable. Your wallet has been refunded.");
  }

  // ── 3. Credit AG Shares ───────────────────────────────────────────────────
  const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  if (shareBalances.length > 0) {
    await db.update(shareBalancesTable).set({
      shares:      String(parseFloat(shareBalances[0].shares as string) + sharesEarned),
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
  }).where(eq(globalShareStateTable.id, globalState.id));

  await db.insert(transactionsTable).values({
    userId, type, amount: String(amount), description, status: "success",
  });

  // ── 4. Transaction bonus ──────────────────────────────────────────────────
  const bonusRate   = getTransactionBonusRate(newTotalSold);
  const bonusNaira  = amount * bonusRate;
  const bonusShares = bonusRate > 0 ? bonusNaira / sharePrice : 0;
  if (bonusShares > 0) {
    const latest = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (latest.length > 0) {
      await db.update(shareBalancesTable).set({
        shares:      String(parseFloat(latest[0].shares as string) + bonusShares),
        totalEarned: String(parseFloat(latest[0].totalEarned as string) + bonusShares),
      }).where(eq(shareBalancesTable.userId, userId));
      await db.update(globalShareStateTable)
        .set({ totalSold: String(newTotalSold + bonusShares) })
        .where(eq(globalShareStateTable.id, globalState.id));
      await db.insert(shareTransactionsTable).values({
        userId, type: "earn", shares: String(bonusShares),
        nairaAmount: String(bonusNaira), sharePrice: String(sharePrice),
      });
    }
  }

  return {
    success: true,
    provider,
    message: `${description} successful!`,
    discount,
    cashback,
    sharesEarned,
    bonusShares,
    bonusRate,
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// POST /bills/electricity
router.post("/electricity", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { disco, meterNumber, amount, meterType, payWithShares } = req.body;
    if (!disco || !meterNumber || !amount || !meterType) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }
    if (amount < 500) {
      res.status(400).json({ error: "Minimum electricity payment is ₦500" });
      return;
    }

    const result = await processBillPayment(
      req.userId!,
      amount,
      "bill",
      `${disco.toUpperCase()} electricity for meter ${meterNumber} (${meterType})`,
      payWithShares || false,
      () => callExternalElectricity(disco, meterNumber, amount, meterType),
    );

    // Generate a token for simulated/vtpass (VTU.ng returns a real token)
    const token = Math.random().toString(36).substring(2, 18).toUpperCase();
    res.json({ ...result, token });
  } catch (err: any) {
    req.log.error({ err }, "Electricity payment failed");
    res.status(400).json({ error: err.message || "Payment failed" });
  }
});

// POST /bills/tv
router.post("/tv", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { provider, smartcard, planCode, amount, payWithShares } = req.body;
    if (!provider || !smartcard || !planCode || !amount) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }

    const result = await processBillPayment(
      req.userId!,
      amount,
      "bill",
      `${provider.toUpperCase()} TV subscription for card ${smartcard}`,
      payWithShares || false,
      () => callExternalTv(provider, smartcard, planCode, amount),
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "TV payment failed");
    res.status(400).json({ error: err.message || "Payment failed" });
  }
});

export default router;
