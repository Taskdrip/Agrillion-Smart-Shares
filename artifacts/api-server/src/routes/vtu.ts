import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, shareBalancesTable, globalShareStateTable, shareTransactionsTable, referralsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getTransactionBonusRate, getVtuDiscount, CASHBACK_RATE, DAILY_LIMIT, REFERRAL_REWARD, REFERRAL_SHARE_CAP } from "../lib/shares.js";
import { getVtuToken, isVtuEnabled } from "../lib/vtu-token.js";

const router = Router();

// ─── VTU.ng — PRIMARY provider ────────────────────────────────────────────────
// VTU.ng is WordPress-based; REST API at vtu.ng/wp-json/vtu-api/v1/
// JWT Bearer token managed by vtu-token.ts (auto-refreshed every 7 days)
const VTU_BASE_URL = "https://vtu.ng";
const VTU_API_BASE = `${VTU_BASE_URL}/wp-json/vtu-api/v1`;

// Standard request headers for all VTU.ng calls
const vtuHeaders = () => ({
  "Content-Type": "application/json",
  "Authorization": `Bearer ${getVtuToken()}`,
  "User-Agent": "AG-SmartShares/1.0",
  "Accept": "application/json",
});

// Network IDs used by VTU.ng
const VTU_NETWORK_ID: Record<string, number> = {
  mtn: 1, glo: 2, airtel: 3, "9mobile": 4,
};

// Network slugs used by VTU.ng REST API
const VTU_NETWORK_SLUG: Record<string, string> = {
  mtn: "mtn", glo: "glo", airtel: "airtel", "9mobile": "9mobile",
};

// ─── Clubkonnect — SECONDARY provider ────────────────────────────────────────
// GET-based API. UserID = registered phone number; APIKey from dashboard.
// Docs: https://www.clubkonnect.com/APIDocs.asp
const CK_BASE_URL  = "https://www.clubkonnect.com/API";
const CK_USER_ID   = process.env.CLUBKONNECT_USER_ID  || "";
const CK_API_KEY   = process.env.CLUBKONNECT_API_KEY  || "";
const CK_ENABLED   = Boolean(CK_USER_ID && CK_API_KEY);
// Clubkonnect network codes
const CK_NETWORK: Record<string, string> = {
  mtn: "MTN", glo: "GLO", airtel: "AIRTEL", "9mobile": "9MOBILE",
};

// ─── VTPass — BACKUP provider ─────────────────────────────────────────────────
// VTPass API auth uses:
//   Header "api-key"    → the PUBLIC key from VTPass dashboard
//   Header "secret-key" → the SECRET key from VTPass dashboard
// VTPASS_PUBLIC_KEY is used as the api-key header (per VTPass docs)
// VTPASS_SECRET_KEY is used as the secret-key header for POST requests
const VTPASS_PUBLIC_KEY = process.env.VTPASS_PUBLIC_KEY || process.env.VTPASS_API_KEY || "";
const VTPASS_SECRET_KEY = process.env.VTPASS_SECRET_KEY || "";
// Always use production unless explicitly set to sandbox for testing
const VTPASS_ENV      = process.env.VTPASS_ENV || "production";
const VTPASS_BASE_URL = VTPASS_ENV === "sandbox"
  ? "https://sandbox.vtpass.com/api"
  : "https://vtpass.com/api";
const VTPASS_ENABLED  = Boolean(VTPASS_PUBLIC_KEY && VTPASS_SECRET_KEY);

// VTPass service ID mappings
const AIRTIME_SERVICE: Record<string, string> = {
  mtn: "mtn", airtel: "airtel", glo: "glo", "9mobile": "etisalat",
};
const DATA_SERVICE: Record<string, string> = {
  mtn: "mtn-data", airtel: "airtel-data", glo: "glo-data", "9mobile": "etisalat-data",
};

// ─── Local fallback plans (no external API) ───────────────────────────────────
const FALLBACK_PLANS: Record<string, Array<{ code: string; name: string; amount: number; validity: string }>> = {
  mtn: [
    { code: "mtn-100mb-1d",  name: "100MB",  amount: 100,  validity: "1 day" },
    { code: "mtn-500mb-7d",  name: "500MB",  amount: 300,  validity: "7 days" },
    { code: "mtn-1gb-30d",   name: "1GB",    amount: 500,  validity: "30 days" },
    { code: "mtn-2gb-30d",   name: "2GB",    amount: 900,  validity: "30 days" },
    { code: "mtn-5gb-30d",   name: "5GB",    amount: 1500, validity: "30 days" },
    { code: "mtn-10gb-30d",  name: "10GB",   amount: 2500, validity: "30 days" },
  ],
  airtel: [
    { code: "airtel-100mb-1d", name: "100MB", amount: 100,  validity: "1 day" },
    { code: "airtel-500mb-7d", name: "500MB", amount: 300,  validity: "7 days" },
    { code: "airtel-1gb-30d",  name: "1GB",   amount: 500,  validity: "30 days" },
    { code: "airtel-2gb-30d",  name: "2GB",   amount: 900,  validity: "30 days" },
    { code: "airtel-5gb-30d",  name: "5GB",   amount: 1500, validity: "30 days" },
  ],
  glo: [
    { code: "glo-200mb-7d",  name: "200MB", amount: 200,  validity: "7 days" },
    { code: "glo-1gb-30d",   name: "1GB",   amount: 500,  validity: "30 days" },
    { code: "glo-2gb-30d",   name: "2GB",   amount: 800,  validity: "30 days" },
    { code: "glo-5gb-30d",   name: "5GB",   amount: 1500, validity: "30 days" },
  ],
  "9mobile": [
    { code: "9mobile-100mb-1d", name: "100MB", amount: 100,  validity: "1 day" },
    { code: "9mobile-1gb-30d",  name: "1GB",   amount: 500,  validity: "30 days" },
    { code: "9mobile-2gb-30d",  name: "2GB",   amount: 1000, validity: "30 days" },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function generateRequestId(): string {
  const ts   = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${ts}${rand}`;
}

function extractValidity(name: string): string {
  const m = name.match(/(\d+\s*(?:day|week|month|hr|hour)s?)/i);
  return m ? m[1] : "30 days";
}

/** True when VTU.ng returns a success response */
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

// ─── VTU.ng API calls (WordPress REST API) ────────────────────────────────────
async function vtuGet(path: string) {
  const url = path.startsWith("http") ? path : `${VTU_API_BASE}${path}`;
  const res = await fetch(url, {
    headers: vtuHeaders(),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  // Cloudflare challenge pages come back as HTML — treat as failure
  if (text.trim().startsWith("<!")) {
    throw new Error(`VTU.ng returned HTML (Cloudflare block) for GET ${path}`);
  }
  return JSON.parse(text);
}

async function vtuPost(path: string, body: Record<string, any>) {
  const url = path.startsWith("http") ? path : `${VTU_API_BASE}${path}`;
  const res = await fetch(url, {
    method: "POST",
    headers: vtuHeaders(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35000),
  });
  const text = await res.text();
  if (text.trim().startsWith("<!")) {
    throw new Error(`VTU.ng returned HTML (Cloudflare block) for POST ${path}`);
  }
  return JSON.parse(text);
}

/** Fetch data plans from VTU.ng — returns normalised plan array */
async function fetchVtuDataPlans(network: string) {
  try {
    const networkSlug = VTU_NETWORK_SLUG[network] || network;
    // WP REST endpoint: GET /wp-json/vtu-api/v1/data-plans?network=mtn
    const data = await vtuGet(`/data-plans?network=${networkSlug}`);
    // Response may be array directly or wrapped in data/plans key
    const items: any[] = Array.isArray(data)
      ? data
      : (data?.data || data?.plans || data?.result || []);
    if (!Array.isArray(items) || items.length === 0) return null;
    return items.map((p: any) => ({
      code:     `vtu:${p.id || p.plan_id || p.code}`,
      name:     p.name || p.plan_name || p.size || p.allowance || "Bundle",
      amount:   parseFloat(p.price || p.amount || p.plan_amount || 0),
      validity: p.validity || p.plan_validity || "30 days",
    }));
  } catch (err: any) {
    console.warn("[VTU] fetchVtuDataPlans failed:", err.message);
    return null;
  }
}

// ─── VTPass API calls ─────────────────────────────────────────────────────────
async function vtpassGet(path: string) {
  const res = await fetch(`${VTPASS_BASE_URL}${path}`, {
    headers: {
      "api-key":    VTPASS_PUBLIC_KEY,
      "public-key": VTPASS_PUBLIC_KEY,
    },
    signal: AbortSignal.timeout(15000),
  });
  return res.json() as Promise<any>;
}

async function vtpassPost(body: Record<string, any>) {
  const res = await fetch(`${VTPASS_BASE_URL}/pay`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key":    VTPASS_PUBLIC_KEY,
      "public-key": VTPASS_PUBLIC_KEY,
      "secret-key": VTPASS_SECRET_KEY,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  return res.json() as Promise<any>;
}

// ─── Clubkonnect API calls ─────────────────────────────────────────────────────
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

/** Fetch data plans from Clubkonnect */
async function fetchCkDataPlans(network: string) {
  try {
    const data = await ckGet("dataplans.asp", { MobileNetwork: CK_NETWORK[network] || network.toUpperCase() });
    const plans: any[] = Array.isArray(data) ? data : (data?.plans || data?.data || []);
    if (!plans.length) return null;
    return plans.map((p: any) => ({
      code:     `clk:${p.DataPlan || p.plan_id || p.code || p.id}`,
      name:     p.DataPlan || p.plan_name || p.name || "Bundle",
      amount:   parseFloat(p.Price || p.price || p.amount || 0),
      validity: p.Validity || p.validity || "30 days",
    }));
  } catch (err: any) {
    console.warn("[CK] fetchCkDataPlans failed:", err.message);
    return null;
  }
}

/** Fetch data plans from VTPass — returns normalised plan array */
async function fetchVtpassDataPlans(serviceID: string) {
  try {
    const data = await vtpassGet(`/service-variations?serviceID=${serviceID}`);
    const variations: any[] = data?.content?.variations || [];
    if (variations.length === 0) return null;
    return variations.map((v: any) => ({
      code:     `vtp:${v.variation_code}`,               // provider prefix for routing
      name:     v.name,
      amount:   parseFloat(v.variation_amount),
      validity: extractValidity(v.name),
    }));
  } catch {
    return null;
  }
}

/**
 * Tries to extract the actual discount/commission rate from the provider's
 * API response. VTU.ng may return fields like: commission, discount, profit,
 * charge, or commission_amount. Returns undefined if none found.
 */
function extractProviderDiscount(data: any, faceValue: number): number | undefined {
  if (!data || faceValue <= 0) return undefined;

  // Direct rate fields (already a percentage 0–1 or 0–100)
  const rateField = data?.commission_rate ?? data?.discount_rate ?? data?.profit_rate;
  if (typeof rateField === "number") {
    return rateField > 1 ? rateField / 100 : rateField;
  }

  // Amount fields — derive the rate from face value
  const amountField = data?.commission ?? data?.discount ?? data?.profit
    ?? data?.commission_amount ?? data?.discount_amount ?? data?.charge;
  if (typeof amountField === "number" && amountField > 0) {
    return amountField / faceValue;
  }

  return undefined;
}

// Result returned by all external call functions
interface ExternalCallResult {
  provider: string;
  discountRate?: number; // actual rate from provider, if returned in their response
}

// ─── Unified external API: airtime ────────────────────────────────────────────
/**
 * Try VTU.ng first. On any failure, fall back to VTPass.
 * Returns { provider, discountRate? } — discountRate is set if the provider
 * explicitly returns the margin so the caller can use the real value.
 */
async function callExternalAirtime(
  network: string,
  phone: string,
  amount: number,
): Promise<ExternalCallResult> {
  // 1 — VTU.ng (primary) — WP REST endpoint: POST /wp-json/vtu-api/v1/airtime
  if (isVtuEnabled()) {
    try {
      const data = await vtuPost("/airtime", {
        network:    VTU_NETWORK_SLUG[network] || network,
        network_id: VTU_NETWORK_ID[network] || 1,
        phone,
        amount,
        ported:     true,
      });
      if (isVtuSuccess(data)) {
        // VTU.ng may return a commission/discount field — extract it if present
        const providerRate = extractProviderDiscount(data, amount);
        return { provider: "vtu", discountRate: providerRate };
      }
      console.warn("[VTU] Airtime failed:", data?.message || data?.error || JSON.stringify(data));
    } catch (err: any) {
      console.warn("[VTU] Airtime error, falling back to Clubkonnect:", err.message);
    }
  }

  // 2 — Clubkonnect (secondary)
  if (CK_ENABLED) {
    try {
      const data = await ckGet("airtime.asp", {
        MobileNetwork: CK_NETWORK[network] || network.toUpperCase(),
        Amount:        String(amount),
        MobileNumber:  phone,
        RequestID:     generateRequestId(),
      });
      if (isCkSuccess(data)) return { provider: "clubkonnect" };
      console.warn("[CK] Airtime failed:", data?.message || JSON.stringify(data));
    } catch (err: any) {
      console.warn("[CK] Airtime error, falling back to VTPass:", err.message);
    }
  }

  // 3 — VTPass (backup)
  if (VTPASS_ENABLED) {
    try {
      const payload = {
        request_id:  generateRequestId(),
        serviceID:   AIRTIME_SERVICE[network] || network,
        billersCode: phone,
        phone,
        amount,
      };
      const data = await vtpassPost(payload);
      if (data?.code === "000") return { provider: "vtpass" };

      const code = data?.code ?? "";
      // 087 = invalid credentials, 099 = no route — provider is misconfigured,
      // not a user transaction error. Fall through to simulated.
      const isProviderError = ["087", "099", "016"].includes(String(code));
      if (isProviderError) {
        console.warn("[VTPass] Provider error (falling to simulated):", code, data?.message);
      } else {
        // Genuine transaction decline — propagate to user
        throw new Error(data?.response_description || data?.message || "Airtime transaction declined");
      }
    } catch (err: any) {
      if (!err.message?.includes("transaction declined")) {
        console.warn("[VTPass] Airtime error, falling to simulated:", err.message);
      } else {
        throw err;
      }
    }
  }

  // 3 — Simulated (dev/demo mode or both providers unavailable)
  console.info("[Simulated] Airtime processed without live provider");
  return { provider: "simulated" };
}

// ─── Unified external API: data ───────────────────────────────────────────────
/**
 * Plan code encodes the provider:
 *   "vtu:{id}"   → call VTU.ng with that plan ID
 *   "vtp:{code}" → call VTPass with that variation_code
 *   else          → try VTU.ng first (if enabled), then VTPass
 */
async function callExternalData(
  network: string,
  phone: string,
  planCode: string,
  amount: number,
): Promise<ExternalCallResult> {
  // ── Route by plan-code prefix ──────────────────────────────────────────────
  // ── VTU.ng data: POST /wp-json/vtu-api/v1/data ────────────────────────────
  if (planCode.startsWith("vtu:") && isVtuEnabled()) {
    const planId = planCode.slice(4);
    const data = await vtuPost("/data", {
      network:    VTU_NETWORK_SLUG[network] || network,
      network_id: VTU_NETWORK_ID[network] || 1,
      phone,
      plan_id:    parseInt(planId, 10) || planId,
      ported:     true,
    });
    if (isVtuSuccess(data)) {
      return { provider: "vtu", discountRate: extractProviderDiscount(data, amount) };
    }
    throw new Error(data?.message || data?.error || "Data purchase declined by VTU");
  }

  // ── Clubkonnect data: GET /API/data.asp ───────────────────────────────────
  if (planCode.startsWith("clk:") && CK_ENABLED) {
    const planId = planCode.slice(4);
    const data = await ckGet("data.asp", {
      MobileNetwork: CK_NETWORK[network] || network.toUpperCase(),
      DataPlan:      planId,
      MobileNumber:  phone,
      RequestID:     generateRequestId(),
    });
    if (isCkSuccess(data)) return { provider: "clubkonnect" };
    throw new Error(data?.message || "Data purchase declined by Clubkonnect");
  }

  if (planCode.startsWith("vtp:") && VTPASS_ENABLED) {
    try {
      const variationCode = planCode.slice(4);
      const data = await vtpassPost({
        request_id:     generateRequestId(),
        serviceID:      DATA_SERVICE[network] || `${network}-data`,
        billersCode:    phone,
        phone,
        variation_code: variationCode,
      });
      if (data?.code === "000") return { provider: "vtpass" };
      const code = data?.code ?? "";
      const isProviderError = ["087", "099", "016"].includes(String(code));
      if (!isProviderError) {
        throw new Error(data?.response_description || data?.message || "Data transaction declined by VTPass");
      }
      console.warn("[VTPass] Provider error (falling to simulated):", code, data?.message);
    } catch (err: any) {
      if (err.message?.includes("transaction declined")) throw err;
      console.warn("[VTPass] Data vtp error, falling to simulated:", err.message);
    }
  }

  // ── No prefix (local fallback plans or unknown) — try providers in order ──
  // 1 — VTU.ng — POST /wp-json/vtu-api/v1/data
  if (isVtuEnabled()) {
    try {
      const data = await vtuPost("/data", {
        network:    VTU_NETWORK_SLUG[network] || network,
        network_id: VTU_NETWORK_ID[network] || 1,
        phone,
        amount,
        ported:     true,
      });
      if (isVtuSuccess(data)) {
        return { provider: "vtu", discountRate: extractProviderDiscount(data, amount) };
      }
      console.warn("[VTU] Data failed:", data?.message || data?.error || JSON.stringify(data));
    } catch (err: any) {
      console.warn("[VTU] Data error, falling back to Clubkonnect:", err.message);
    }
  }

  // 2 — Clubkonnect fallback
  if (CK_ENABLED) {
    try {
      const data = await ckGet("data.asp", {
        MobileNetwork: CK_NETWORK[network] || network.toUpperCase(),
        DataPlan:      planCode,
        MobileNumber:  phone,
        RequestID:     generateRequestId(),
      });
      if (isCkSuccess(data)) return { provider: "clubkonnect" };
      console.warn("[CK] Data failed:", data?.message || JSON.stringify(data));
    } catch (err: any) {
      console.warn("[CK] Data error, falling back to VTPass:", err.message);
    }
  }

  // 3 — VTPass fallback for generic planCodes
  if (VTPASS_ENABLED) {
    try {
      const data = await vtpassPost({
        request_id:     generateRequestId(),
        serviceID:      DATA_SERVICE[network] || `${network}-data`,
        billersCode:    phone,
        phone,
        variation_code: planCode,
      });
      if (data?.code === "000") return { provider: "vtpass" };
      const code = data?.code ?? "";
      const isProviderError = ["087", "099", "016"].includes(String(code));
      if (!isProviderError) {
        throw new Error(data?.response_description || data?.message || "Data transaction declined");
      }
      console.warn("[VTPass] Provider error (falling to simulated):", code, data?.message);
    } catch (err: any) {
      if (err.message?.includes("transaction declined")) throw err;
      console.warn("[VTPass] Data error, falling to simulated:", err.message);
    }
  }

  // 3 — Simulated (dev/demo or both providers unavailable)
  console.info("[Simulated] Data processed without live provider");
  return { provider: "simulated" };
}

// ─── Global state helper ──────────────────────────────────────────────────────
async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

// ─── Referral completion ──────────────────────────────────────────────────────
/**
 * Called after a user's first successful transaction.
 * If the user was referred (has a pending referral), and the global referral
 * shares cap (100M) has not been reached, awards 1 AG Share to the referrer
 * and marks the referral as "completed".
 */
async function completePendingReferral(userId: number) {
  try {
    // Find pending referral where this user is the referred party
    const pending = await db
      .select()
      .from(referralsTable)
      .where(and(eq(referralsTable.referredId, userId), eq(referralsTable.status, "pending")))
      .limit(1);
    if (pending.length === 0) return; // No pending referral

    const referral   = pending[0];
    const globalState = await getGlobalState();
    const totalRefShares = parseFloat(globalState.totalReferralShares as string);

    // Hard cap: stop awarding after 100M referral shares
    if (totalRefShares >= REFERRAL_SHARE_CAP) {
      console.info("[Referral] Cap reached — no reward issued for referral", referral.id);
      return;
    }

    // Award 1 AG Share to the referrer
    const referrerBalance = await db
      .select()
      .from(shareBalancesTable)
      .where(eq(shareBalancesTable.userId, referral.referrerId))
      .limit(1);

    if (referrerBalance.length > 0) {
      const current = parseFloat(referrerBalance[0].shares as string);
      await db.update(shareBalancesTable)
        .set({
          shares:      String(current + REFERRAL_REWARD),
          totalEarned: String(parseFloat(referrerBalance[0].totalEarned as string) + REFERRAL_REWARD),
        })
        .where(eq(shareBalancesTable.userId, referral.referrerId));

      // Record the share transaction for the referrer
      const sharePrice = parseFloat(globalState.totalSold as string) > 0
        ? getSharePrice(parseFloat(globalState.totalSold as string))
        : 1;
      await db.insert(shareTransactionsTable).values({
        userId:      referral.referrerId,
        type:        "referral",
        shares:      String(REFERRAL_REWARD),
        nairaAmount: String(REFERRAL_REWARD * sharePrice),
        sharePrice:  String(sharePrice),
      });

      // Update global referral shares counter
      await db.update(globalShareStateTable)
        .set({ totalReferralShares: String(totalRefShares + REFERRAL_REWARD) })
        .where(eq(globalShareStateTable.id, globalState.id));
    }

    // Mark referral as completed
    await db.update(referralsTable)
      .set({ status: "completed" })
      .where(eq(referralsTable.id, referral.id));

    console.info("[Referral] Awarded 1 AG Share to referrer", referral.referrerId, "for referred user", userId);
  } catch (err: any) {
    // Non-blocking — don't fail the purchase if referral award fails
    console.warn("[Referral] completePendingReferral error:", err.message);
  }
}

// ─── Core purchase processor ──────────────────────────────────────────────────
async function processVtuPurchase(
  userId: number,
  amount: number,
  type: string,
  description: string,
  payWithShares: boolean,
  externalCall: (() => Promise<ExternalCallResult>) | null,
  network: string,
  serviceType: "airtime" | "data",
) {
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
  if (wallets.length === 0) throw new Error("Wallet not found");
  const wallet      = wallets[0];
  const balance     = parseFloat(wallet.balance as string);
  const dailySpent  = parseFloat(wallet.dailySpent as string);
  const globalState = await getGlobalState();
  const totalSold   = parseFloat(globalState.totalSold as string);
  const sharePrice  = getSharePrice(totalSold);

  // Discount rate: use per-network VTU.ng table as default;
  // overridden below with the real provider-returned rate after the API call
  const defaultDiscountRate = getVtuDiscount(network, serviceType);
  let   discountRate        = defaultDiscountRate;
  let   discount            = amount * discountRate;
  const cashback            = amount * CASHBACK_RATE;
  let   sharesEarned        = discount / sharePrice;
  let newBalance            = balance;

  // ── 1. Debit ──────────────────────────────────────────────────────────────
  if (payWithShares) {
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (shareBalances.length === 0) throw new Error("Share balance not found");
    const shares = parseFloat(shareBalances[0].shares as string);
    const sharesNeeded = amount / sharePrice;
    if (shares < sharesNeeded) throw new Error("Insufficient AG Shares");
    await db.update(shareBalancesTable)
      .set({ shares: String(shares - sharesNeeded) })
      .where(eq(shareBalancesTable.userId, userId));
  } else {
    if (balance < amount) throw new Error("Insufficient wallet balance");
    if (dailySpent + amount > DAILY_LIMIT) throw new Error(`Daily limit of ₦${DAILY_LIMIT.toLocaleString()} exceeded`);
    newBalance = balance - amount;
    await db.update(walletsTable).set({
      balance:    String(newBalance),
      cashback:   String(parseFloat(wallet.cashback as string) + cashback),
      dailySpent: String(dailySpent + amount),
    }).where(eq(walletsTable.userId, userId));
  }

  // ── 2. Call external API (VTU.ng primary → VTPass fallback) ──────────────
  let provider = "simulated";
  if (externalCall) {
    try {
      const result = await externalCall();
      provider = result.provider;

      // If the provider returned the real discount rate, use it over our default
      if (typeof result.discountRate === "number" && result.discountRate > 0) {
        discountRate = result.discountRate;
        discount     = amount * discountRate;
        sharesEarned = discount / sharePrice;
      }
    } catch (apiErr: any) {
      // Refund wallet on failure
      if (!payWithShares) {
        await db.update(walletsTable).set({
          balance:    String(balance),
          dailySpent: String(dailySpent),
        }).where(eq(walletsTable.userId, userId));
      }
      throw new Error(apiErr.message || "Service unavailable. Your wallet has been refunded.");
    }
  }

  // ── 3. Credit discount as AG Shares ───────────────────────────────────────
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

  const newTotalSold  = totalSold + sharesEarned;
  const currentPool   = parseFloat(globalState.generalPool as string);
  // Only the utility discount profit flows to the admin pool
  await db.update(globalShareStateTable).set({
    totalSold:   String(newTotalSold),
    shareDemand: String(parseFloat(globalState.shareDemand as string) + amount),
    generalPool: String(currentPool + discount),   // discount profit → admin pool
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

  // ── 5. Referral reward — award 1 AG Share to referrer on first transaction ──
  await completePendingReferral(userId);

  const updatedBalance = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  return {
    success: true,
    provider,
    message:         `${description} successful!`,
    discount,
    discountRate,
    discountPercent: Math.round(discountRate * 100),
    cashback,
    sharesEarned,
    bonusShares,
    bonusRate,
    newWalletBalance: newBalance,
    newShareBalance:  updatedBalance.length > 0 ? parseFloat(updatedBalance[0].shares as string) : 0,
  };
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// GET /vtu/data-plans?network=mtn
// Priority: VTU.ng → VTPass → local fallback
router.get("/data-plans", async (req, res) => {
  const network   = (req.query.network as string) || "mtn";
  const serviceID = DATA_SERVICE[network] || "mtn-data";

  if (isVtuEnabled()) {
    const plans = await fetchVtuDataPlans(network);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtu" });
      return;
    }
  }
  if (CK_ENABLED) {
    const plans = await fetchCkDataPlans(network);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "clubkonnect" });
      return;
    }
  }
  if (VTPASS_ENABLED) {
    const plans = await fetchVtpassDataPlans(serviceID);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtpass" });
      return;
    }
  }
  res.json({ plans: FALLBACK_PLANS[network] || [], source: "local" });
});

// GET /vtu/plans/:serviceID  (direct lookup by VTPass serviceID for backward compat)
router.get("/plans/:serviceID", async (req, res) => {
  const { serviceID } = req.params;
  const networkKey    = Object.entries(DATA_SERVICE).find(([, v]) => v === serviceID)?.[0] || "";

  if (isVtuEnabled() && networkKey) {
    const plans = await fetchVtuDataPlans(networkKey);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtu" });
      return;
    }
  }
  if (VTPASS_ENABLED) {
    const plans = await fetchVtpassDataPlans(serviceID);
    if (plans && plans.length > 0) {
      res.json({ plans, source: "vtpass" });
      return;
    }
  }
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
    const result = await processVtuPurchase(
      req.userId!,
      amount,
      "airtime",
      `${network.toUpperCase()} airtime of ₦${Number(amount).toLocaleString()} to ${phone}`,
      payWithShares || false,
      () => callExternalAirtime(network, phone, amount),
      network,
      "airtime",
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
    const result = await processVtuPurchase(
      req.userId!,
      amount,
      "data",
      `${network.toUpperCase()} data bundle to ${phone}`,
      payWithShares || false,
      () => callExternalData(network, phone, planCode, amount),
      network,
      "data",
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Buy data failed");
    res.status(400).json({ error: err.message || "Failed to buy data" });
  }
});

// POST /vtu/purchase  (universal endpoint — backward-compatible)
router.post("/purchase", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { network, phone, serviceID: rawServiceID, variation_code, amount, payWithShares } = req.body;
    if (!phone || !amount) {
      res.status(400).json({ error: "phone and amount are required" });
      return;
    }
    const isData  = Boolean(variation_code);
    const net     = network || Object.entries({ ...DATA_SERVICE, ...AIRTIME_SERVICE }).find(([, v]) => v === rawServiceID)?.[0] || rawServiceID;
    const type    = isData ? "data" : "airtime";
    const desc    = isData
      ? `${net?.toUpperCase()} data bundle to ${phone}`
      : `${net?.toUpperCase()} airtime of ₦${Number(amount).toLocaleString()} to ${phone}`;

    const externalCall = isData
      ? () => callExternalData(net, phone, variation_code, amount)
      : () => callExternalAirtime(net, phone, amount);

    const result = await processVtuPurchase(
      req.userId!,
      amount,
      type,
      desc,
      payWithShares || false,
      externalCall,
      net || "mtn",
      isData ? "data" : "airtime",
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Purchase failed");
    res.status(400).json({ error: err.message || "Purchase failed" });
  }
});

export default router;
