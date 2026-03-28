// ============================================================
// 50-Phase AG Smart Shares Pricing Engine
// Total public supply: 500,000,000 (50% of 1B)
// Each phase = 10,000,000 shares
// ============================================================

export const TOTAL_SUPPLY = 1_000_000_000;
export const PUBLIC_SUPPLY = 500_000_000;
export const PHASE_SIZE = 10_000_000;
export const TOTAL_PHASES = 50;
export const PLATFORM_FEE = 0.05;
export const DAILY_LIMIT = 1_000_000;
export const REFERRAL_THRESHOLD = 5;
export const REFERRAL_REWARD = 0.1;
export const DISCOUNT_RATE = 0.05; // 5% base discount (3-10% range)
export const CASHBACK_RATE = 0.01;

// 50-phase pricing schedule
const PHASE_PRICES: Record<number, number> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 7,
  7: 10,
  8: 12,
  9: 15,
  10: 18,
  11: 20,
  12: 25,
  13: 30,
  14: 35,
  15: 40,
  16: 50,
  17: 60,
  18: 70,
  19: 80,
  20: 100,
  21: 120,
  22: 140,
  23: 160,
  24: 180,
  25: 200,
  26: 250,
  27: 300,
  28: 350,
  29: 400,
  30: 500,
  31: 600,
  32: 700,
  33: 800,
  34: 900,
  35: 1000,
  36: 1200,
  37: 1500,
  38: 1800,
  39: 2000,
  40: 2500,
  41: 3000,
  42: 3500,
  43: 4000,
  44: 5000,
  45: 6000,
  46: 8000,
  47: 10000,
  48: 15000,
  49: 18000,
  50: 20000,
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

export function getVtuDiscount(amount: number): number {
  // 3-10% discount based on amount
  if (amount >= 5000) return 0.10;
  if (amount >= 2000) return 0.08;
  if (amount >= 1000) return 0.06;
  if (amount >= 500) return 0.05;
  return 0.03;
}
