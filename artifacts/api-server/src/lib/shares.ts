const TIERS = [
  { upTo: 5_000_000, price: 1 },
  { upTo: 10_000_000, price: 5 },
  { upTo: 20_000_000, price: 20 },
  { upTo: 30_000_000, price: 100 },
  { upTo: 40_000_000, price: 500 },
  { upTo: 50_000_000, price: 1000 },
];

export const TOTAL_SUPPLY = 1_000_000_000;
export const PLATFORM_FEE = 0.05;

export function getSharePrice(totalSold: number): number {
  for (const tier of TIERS) {
    if (totalSold < tier.upTo) {
      return tier.price;
    }
  }
  return 1000;
}

export function getNextTier(totalSold: number): { nextTierAt: number | null; nextTierPrice: number | null } {
  for (const tier of TIERS) {
    if (totalSold < tier.upTo) {
      const tierIndex = TIERS.indexOf(tier);
      if (tierIndex + 1 < TIERS.length) {
        return { nextTierAt: tier.upTo, nextTierPrice: TIERS[tierIndex + 1].price };
      }
      return { nextTierAt: null, nextTierPrice: null };
    }
  }
  return { nextTierAt: null, nextTierPrice: null };
}

export function getTierIndex(totalSold: number): number {
  for (let i = 0; i < TIERS.length; i++) {
    if (totalSold < TIERS[i].upTo) return i + 1;
  }
  return TIERS.length;
}

export function getMiningRate(remainingSupply: number): number {
  if (remainingSupply > 400_000_000) return 0.05;
  if (remainingSupply > 300_000_000) return 0.025;
  if (remainingSupply > 200_000_000) return 0.015;
  if (remainingSupply > 100_000_000) return 0.01;
  return 0;
}

export const DISCOUNT_RATE = 0.01;
export const CASHBACK_RATE = 0.005;
export const DAILY_LIMIT = 1_000_000;
export const REFERRAL_THRESHOLD = 5;
export const REFERRAL_REWARD = 0.1;
