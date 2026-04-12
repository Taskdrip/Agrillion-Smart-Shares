// ============================================================
// 50-Phase AG Smart Shares Pricing Engine
// Total public supply: 500,000,000 (50% of 1B)
// Each phase = 10,000,000 shares
// ============================================================

export const TOTAL_SUPPLY = 1_000_000_000;
export const PUBLIC_SUPPLY = 500_000_000;
export const PHASE_SIZE = 10_000_000;
export const TOTAL_PHASES = 50;
export const PLATFORM_FEE  = 0.05;   // 5%  platform conversion fee → admin pool
export const LEGACY_FEE    = 0.10;   // 10% next-of-kin legacy fee  → admin pool
export const DAILY_LIMIT = 1_000_000;
export const REFERRAL_THRESHOLD = 1;
export const REFERRAL_REWARD    = 1;        // 1 AG Share per qualifying referral
export const REFERRAL_SHARE_CAP = 100_000_000; // max 100M shares awarded via referrals
export const DISCOUNT_RATE = 0.05; // 5% base discount (3-10% range)
export const CASHBACK_RATE = 0.01;

// 50-Phase AG Smart Shares Pricing Schedule (exact prices set by Agrillion Global)
const PHASE_PRICES: Record<number, number> = {
  // Phases 1–10: ₦1 to ₦10
  1:  1,
  2:  2,
  3:  3,
  4:  4,
  5:  5,
  6:  6,
  7:  7,
  8:  8,
  9:  9,
  10: 10,
  // Phases 11–15: ₦12 to ₦20
  11: 12,
  12: 14,
  13: 16,
  14: 18,
  15: 20,
  // Phases 16–20: ₦25 to ₦50
  16: 25,
  17: 30,
  18: 35,
  19: 40,
  20: 50,
  // Phases 21–25: ₦60 to ₦100
  21: 60,
  22: 70,
  23: 80,
  24: 90,
  25: 100,
  // Phases 26–30: ₦120 to ₦200
  26: 120,
  27: 140,
  28: 160,
  29: 180,
  30: 200,
  // Phases 31–35: ₦225 to ₦350
  31: 225,
  32: 250,
  33: 275,
  34: 300,
  35: 350,
  // Phases 36–40: ₦400 to ₦600
  36: 400,
  37: 450,
  38: 500,
  39: 550,
  40: 600,
  // Phases 41–50: escalating scarcity premium
  41: 750,
  42: 875,
  43: 1000,
  44: 1250,
  45: 1500,
  46: 2000,
  47: 2500,
  48: 3750,
  49: 4500,
  50: 5000,
};

export function getPhase(totalSold: number): number {
  const phase = Math.floor(totalSold / PHASE_SIZE) + 1;
  return Math.min(phase, TOTAL_PHASES);
}

export function getSharePrice(totalSold: number, demandMultiplier = 1.0): number {
  const phase = getPhase(totalSold);
  const basePrice = PHASE_PRICES[phase] ?? 20000;
  return Math.round(basePrice * demandMultiplier * 100) / 100;
}

export function getNextPhasePrice(totalSold: number): number {
  const phase = getPhase(totalSold);
  const nextPhase = Math.min(phase + 1, TOTAL_PHASES);
  return PHASE_PRICES[nextPhase] ?? 20000;
}

export function getSharesUntilNextPhase(totalSold: number): number {
  const phase = getPhase(totalSold);
  const nextPhaseStart = phase * PHASE_SIZE;
  return Math.max(0, nextPhaseStart - totalSold);
}

export function getPhasePrices(): Array<{ phase: number; price: number }> {
  return Object.entries(PHASE_PRICES).map(([phase, price]) => ({
    phase: parseInt(phase),
    price,
  }));
}

// Stepped transaction bonus rate tied to scarcity phases
// Phase 1–10  (0–100M sold):   1%
// Phase 11–20 (100–200M sold): 0.4%
// Phase 21–30 (200–300M sold): 0.2%
// Phase 31–40 (300–400M sold): 0.1%
// Phase 41–50 (400–500M sold): 0%
export function getTransactionBonusRate(totalSold: number): number {
  if (totalSold < 100_000_000) return 0.01;
  if (totalSold < 200_000_000) return 0.004;
  if (totalSold < 300_000_000) return 0.002;
  if (totalSold < 400_000_000) return 0.001;
  return 0;
}

// ============================================================
// AI Demand Engine
// Calculates a demand multiplier based on:
// - Transaction velocity (buys in last hour)
// - Total volume in last 24h
// - Unique buyers
// ============================================================

export function calculateDemandMultiplier(
  txVelocity: number,   // transactions per hour
  volume24h: number,    // total ₦ volume last 24h
  uniqueBuyers: number  // unique buyers today
): number {
  let multiplier = 1.0;
  
  // Velocity boost: +0.5% per transaction per hour (capped at +15%)
  const velocityBoost = Math.min(txVelocity * 0.005, 0.15);
  multiplier += velocityBoost;
  
  // Volume boost: +2% per ₦1M volume (capped at +20%)
  const volumeBoost = Math.min((volume24h / 1_000_000) * 0.02, 0.20);
  multiplier += volumeBoost;
  
  // Unique buyer boost: +1% per 5 unique buyers (capped at +10%)
  const buyerBoost = Math.min(Math.floor(uniqueBuyers / 5) * 0.01, 0.10);
  multiplier += buyerBoost;
  
  // Cap total boost at 45% above base price
  return Math.min(multiplier, 1.45);
}

// ─── Per-network reseller discount rates (as received from VTU.ng) ────────────
// These match VTU.ng's published reseller commission table at vtu.ng/pricing/
// Airtime margins: the percentage of face value VTU.ng pays to resellers
// Data margins: the % discount embedded in VTU.ng's data plan pricing
export const VTU_AIRTIME_DISCOUNT: Record<string, number> = {
  mtn:     0.025,  // MTN    airtime  — 2.5%
  glo:     0.045,  // Glo    airtime  — 4.5%
  airtel:  0.020,  // Airtel airtime  — 2.0%
  "9mobile": 0.035, // 9mobile airtime — 3.5%
};

export const VTU_DATA_DISCOUNT: Record<string, number> = {
  mtn:     0.020,  // MTN    data — 2.0%
  glo:     0.035,  // Glo    data — 3.5%
  airtel:  0.030,  // Airtel data — 3.0%
  "9mobile": 0.030, // 9mobile data — 3.0%
};

/**
 * Returns the reseller discount rate for a given network + service type.
 * If the provider returns an explicit discountRate in their API response, that
 * value takes precedence — use getVtuDiscount only as the fallback default.
 */
export function getVtuDiscount(network: string, serviceType: "airtime" | "data"): number {
  const table = serviceType === "data" ? VTU_DATA_DISCOUNT : VTU_AIRTIME_DISCOUNT;
  return table[network.toLowerCase()] ?? VTU_AIRTIME_DISCOUNT["mtn"];
}
