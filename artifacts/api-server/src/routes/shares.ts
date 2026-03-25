import { Router } from "express";
import { db } from "@workspace/db";
import { shareBalancesTable, walletsTable, shareTransactionsTable, globalShareStateTable, transactionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getNextTier, getTierIndex, getMiningRate, PLATFORM_FEE, TOTAL_SUPPLY } from "../lib/shares.js";

const router = Router();

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

router.get("/price", async (req, res) => {
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const price = getSharePrice(totalSold);
  const { nextTierAt, nextTierPrice } = getNextTier(totalSold);
  const tier = getTierIndex(totalSold);
  const scarcityPercentage = (totalSold / (TOTAL_SUPPLY * 0.5)) * 100;
  res.json({
    currentPrice: price,
    totalSold,
    totalSupply: TOTAL_SUPPLY,
    nextTierAt,
    nextTierPrice,
    tier,
    scarcityPercentage: Math.min(scarcityPercentage, 100),
  });
});

router.get("/balance", requireAuth, async (req: AuthRequest, res) => {
  const balances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
  if (balances.length === 0) {
    res.json({ shares: 0, valueInNaira: 0, miningRewardsEarned: 0, totalEarned: 0 });
    return;
  }
  const b = balances[0];
  const globalState = await getGlobalState();
  const price = getSharePrice(parseFloat(globalState.totalSold as string));
  const shares = parseFloat(b.shares as string);
  res.json({
    shares,
    valueInNaira: shares * price,
    miningRewardsEarned: parseFloat(b.miningRewardsEarned as string),
    totalEarned: parseFloat(b.totalEarned as string),
  });
});

router.post("/buy", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount < 1) {
      res.status(400).json({ error: "Amount must be at least ₦1" });
      return;
    }
    const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, req.userId!)).limit(1);
    if (wallets.length === 0) {
      res.status(400).json({ error: "Wallet not found" });
      return;
    }
    const wallet = wallets[0];
    const balance = parseFloat(wallet.balance as string);
    if (balance < amount) {
      res.status(400).json({ error: "Insufficient wallet balance" });
      return;
    }
    const globalState = await getGlobalState();
    const totalSold = parseFloat(globalState.totalSold as string);
    const price = getSharePrice(totalSold);
    const fee = amount * PLATFORM_FEE;
    const netAmount = amount - fee;
    const sharesAmount = netAmount / price;
    await db.update(walletsTable).set({ balance: String(balance - amount) }).where(eq(walletsTable.userId, req.userId!));
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
    let newShareBalance = sharesAmount;
    if (shareBalances.length > 0) {
      const current = parseFloat(shareBalances[0].shares as string);
      newShareBalance = current + sharesAmount;
      await db.update(shareBalancesTable).set({
        shares: String(newShareBalance),
        totalEarned: String(parseFloat(shareBalances[0].totalEarned as string) + sharesAmount),
      }).where(eq(shareBalancesTable.userId, req.userId!));
    }
    await db.update(globalShareStateTable).set({
      totalSold: String(totalSold + sharesAmount),
    }).where(eq(globalShareStateTable.id, globalState.id));
    await db.insert(shareTransactionsTable).values({
      userId: req.userId!,
      type: "buy",
      shares: String(sharesAmount),
      nairaAmount: String(amount),
      sharePrice: String(price),
    });
    await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "share_buy",
      amount: String(amount),
      description: `Converted ₦${amount.toLocaleString()} to ${sharesAmount.toFixed(4)} AG Shares`,
      status: "success",
    });
    res.json({
      success: true,
      sharesAmount,
      nairaAmount: amount,
      sharePrice: price,
      fee,
      newShareBalance,
      newWalletBalance: balance - amount,
    });
  } catch (err: any) {
    req.log.error({ err }, "Buy shares failed");
    res.status(500).json({ error: err.message || "Conversion failed" });
  }
});

router.post("/sell", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount < 1) {
      res.status(400).json({ error: "Amount must be at least 1 AG Share" });
      return;
    }
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
    if (shareBalances.length === 0 || parseFloat(shareBalances[0].shares as string) < amount) {
      res.status(400).json({ error: "Insufficient AG Shares" });
      return;
    }
    const globalState = await getGlobalState();
    const totalSold = parseFloat(globalState.totalSold as string);
    const price = getSharePrice(totalSold);
    const nairaAmount = amount * price;
    const fee = nairaAmount * PLATFORM_FEE;
    const netNaira = nairaAmount - fee;
    const currentShares = parseFloat(shareBalances[0].shares as string);
    const newShareBalance = currentShares - amount;
    await db.update(shareBalancesTable).set({ shares: String(newShareBalance) }).where(eq(shareBalancesTable.userId, req.userId!));
    const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, req.userId!)).limit(1);
    let newWalletBalance = netNaira;
    if (wallets.length > 0) {
      newWalletBalance = parseFloat(wallets[0].balance as string) + netNaira;
      await db.update(walletsTable).set({ balance: String(newWalletBalance) }).where(eq(walletsTable.userId, req.userId!));
    }
    await db.insert(shareTransactionsTable).values({
      userId: req.userId!,
      type: "sell",
      shares: String(amount),
      nairaAmount: String(netNaira),
      sharePrice: String(price),
    });
    await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "share_sell",
      amount: String(netNaira),
      description: `Converted ${amount} AG Shares to ₦${netNaira.toLocaleString()}`,
      status: "success",
    });
    res.json({
      success: true,
      sharesAmount: amount,
      nairaAmount: netNaira,
      sharePrice: price,
      fee,
      newShareBalance,
      newWalletBalance,
    });
  } catch (err: any) {
    req.log.error({ err }, "Sell shares failed");
    res.status(500).json({ error: err.message || "Conversion failed" });
  }
});

router.get("/history", requireAuth, async (req: AuthRequest, res) => {
  const history = await db.select().from(shareTransactionsTable)
    .where(eq(shareTransactionsTable.userId, req.userId!))
    .orderBy(desc(shareTransactionsTable.createdAt))
    .limit(50);
  res.json({
    history: history.map(h => ({
      id: h.id,
      type: h.type,
      shares: parseFloat(h.shares as string),
      nairaAmount: parseFloat(h.nairaAmount as string),
      sharePrice: parseFloat(h.sharePrice as string),
      createdAt: h.createdAt,
    })),
  });
});

router.get("/mining/status", requireAuth, async (req: AuthRequest, res) => {
  const balances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const remainingSupply = TOTAL_SUPPLY - totalSold;
  const dailyRate = getMiningRate(remainingSupply);
  let canClaim = true;
  let lastClaimedAt: Date | null = null;
  if (balances.length > 0 && balances[0].lastMiningClaimedAt) {
    lastClaimedAt = new Date(balances[0].lastMiningClaimedAt as Date);
    const now = new Date();
    const hoursSince = (now.getTime() - lastClaimedAt.getTime()) / (1000 * 60 * 60);
    canClaim = hoursSince >= 24;
  }
  res.json({
    dailyRate,
    remainingSupply,
    totalMined: balances.length > 0 ? parseFloat(balances[0].miningRewardsEarned as string) : 0,
    lastClaimedAt,
    pendingReward: canClaim ? dailyRate : 0,
    canClaim,
  });
});

router.post("/mining/claim", requireAuth, async (req: AuthRequest, res) => {
  try {
    const balances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
    const globalState = await getGlobalState();
    const totalSold = parseFloat(globalState.totalSold as string);
    const remainingSupply = TOTAL_SUPPLY - totalSold;
    const dailyRate = getMiningRate(remainingSupply);
    if (dailyRate === 0) {
      res.status(400).json({ error: "Mining has stopped - supply exhausted" });
      return;
    }
    if (balances.length > 0 && balances[0].lastMiningClaimedAt) {
      const lastClaimed = new Date(balances[0].lastMiningClaimedAt as Date);
      const hoursSince = (new Date().getTime() - lastClaimed.getTime()) / (1000 * 60 * 60);
      if (hoursSince < 24) {
        const nextClaimAt = new Date(lastClaimed.getTime() + 24 * 60 * 60 * 1000);
        res.status(400).json({ error: "You can only claim once every 24 hours", nextClaimAt });
        return;
      }
    }
    const now = new Date();
    if (balances.length > 0) {
      const current = parseFloat(balances[0].shares as string);
      const miningEarned = parseFloat(balances[0].miningRewardsEarned as string);
      const total = parseFloat(balances[0].totalEarned as string);
      await db.update(shareBalancesTable).set({
        shares: String(current + dailyRate),
        miningRewardsEarned: String(miningEarned + dailyRate),
        totalEarned: String(total + dailyRate),
        lastMiningClaimedAt: now,
      }).where(eq(shareBalancesTable.userId, req.userId!));
    }
    await db.insert(shareTransactionsTable).values({
      userId: req.userId!,
      type: "mining",
      shares: String(dailyRate),
      nairaAmount: "0",
      sharePrice: String(getSharePrice(totalSold)),
    });
    const nextClaimAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const newBalance = balances.length > 0 ? parseFloat(balances[0].shares as string) + dailyRate : dailyRate;
    res.json({
      success: true,
      reward: dailyRate,
      newShareBalance: newBalance,
      nextClaimAt,
    });
  } catch (err: any) {
    req.log.error({ err }, "Claim mining failed");
    res.status(500).json({ error: "Failed to claim mining reward" });
  }
});

export default router;
