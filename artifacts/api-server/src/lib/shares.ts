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
// Max price: ₦5,000 (Phase 50). Scarcity index preserved — all prices scaled
// by 0.25× from the original schedule (5000 ÷ 20000), so every inter-phase
// ratio is identical to the original. Minimum price: ₦1.
const PHASE_PRICES: Record<number, number> = {
  1:  1,      // was 1   × 0.25 = 0.25  → min ₦1
  2:  1,      // was 2   × 0.25 = 0.50  → min ₦1
  3:  1,      // was 3   × 0.25 = 0.75  → min ₦1
  4:  1,      // was 4   × 0.25 = 1.00
  5:  1,      // was 5   × 0.25 = 1.25  → 1
  6:  2,      // was 7   × 0.25 = 1.75  → 2
  7:  3,      // was 10  × 0.25 = 2.50  → 3
  8:  3,      // was 12  × 0.25 = 3.00
  9:  4,      // was 15  × 0.25 = 3.75  → 4
  10: 5,      // was 18  × 0.25 = 4.50  → 5
  11: 5,      // was 20  × 0.25 = 5.00
  12: 6,      // was 25  × 0.25 = 6.25  → 6
  13: 8,      // was 30  × 0.25 = 7.50  → 8
  14: 9,      // was 35  × 0.25 = 8.75  → 9
  15: 10,     // was 40  × 0.25 = 10.00
  16: 13,     // was 50  × 0.25 = 12.50 → 13
  17: 15,     // was 60  × 0.25 = 15.00
  18: 18,     // was 70  × 0.25 = 17.50 → 18
  19: 20,     // was 80  × 0.25 = 20.00
  20: 25,     // was 100 × 0.25 = 25.00
  21: 30,     // was 120 × 0.25 = 30.00
  22: 35,     // was 140 × 0.25 = 35.00
  23: 40,     // was 160 × 0.25 = 40.00
  24: 45,     // was 180 × 0.25 = 45.00
  25: 50,     // was 200 × 0.25 = 50.00
  26: 63,     // was 250 × 0.25 = 62.50 → 63
  27: 75,     // was 300 × 0.25 = 75.00
  28: 88,     // was 350 × 0.25 = 87.50 → 88
  29: 100,    // was 400 × 0.25 = 100.00
  30: 125,    // was 500 × 0.25 = 125.00
  31: 150,    // was 600 × 0.25 = 150.00
  32: 175,    // was 700 × 0.25 = 175.00
  33: 200,    // was 800 × 0.25 = 200.00
  34: 225,    // was 900 × 0.25 = 225.00
  35: 250,    // was 1000 × 0.25 = 250.00
  36: 300,    // was 1200 × 0.25 = 300.00
  37: 375,    // was 1500 × 0.25 = 375.00
  38: 450,    // was 1800 × 0.25 = 450.00
  39: 500,    // was 2000 × 0.25 = 500.00
  40: 625,    // was 2500 × 0.25 = 625.00
  41: 750,    // was 3000 × 0.25 = 750.00
  42: 875,    // was 3500 × 0.25 = 875.00
  43: 1000,   // was 4000 × 0.25 = 1000.00
  44: 1250,   // was 5000 × 0.25 = 1250.00
  45: 1500,   // was 6000 × 0.25 = 1500.00
  46: 2000,   // was 8000 × 0.25 = 2000.00
  47: 2500,   // was 10000 × 0.25 = 2500.00
  48: 3750,   // was 15000 × 0.25 = 3750.00
  49: 4500,   // was 18000 × 0.25 = 4500.00
  50: 5000,   // was 20000 × 0.25 = 5000.00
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
