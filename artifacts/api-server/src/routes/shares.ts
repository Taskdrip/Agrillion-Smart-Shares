import { Router } from "express";
import { db } from "@workspace/db";
import {
  shareBalancesTable,
  walletsTable,
  shareTransactionsTable,
  globalShareStateTable,
  transactionsTable,
  priceHistoryTable,
} from "@workspace/db";
import { eq, desc, gte, and, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import {
  getSharePrice,
  getNextPhasePrice,
  getSharesUntilNextPhase,
  getPhase,
  getPhasePrices,
  getTransactionBonusRate,
  calculateDemandMultiplier,
  LEGACY_FEE,
  PLATFORM_FEE,
  TOTAL_SUPPLY,
  PUBLIC_SUPPLY,
  PHASE_SIZE,
} from "../lib/shares.js";

const router = Router();

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

async function getDemandMetrics() {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const recentTxs = await db
    .select()
    .from(shareTransactionsTable)
    .where(
      and(
        eq(shareTransactionsTable.type, "buy"),
        gte(shareTransactionsTable.createdAt, oneHourAgo)
      )
    );

  const dayTxs = await db
    .select()
    .from(shareTransactionsTable)
    .where(
      and(
        eq(shareTransactionsTable.type, "buy"),
        gte(shareTransactionsTable.createdAt, oneDayAgo)
      )
    );

  const txVelocity = recentTxs.length;
  const volume24h = dayTxs.reduce((sum, tx) => sum + parseFloat(tx.nairaAmount as string), 0);
  const uniqueBuyers = new Set(dayTxs.map((tx) => tx.userId)).size;

  return { txVelocity, volume24h, uniqueBuyers };
}

// Record price snapshot
async function recordPriceSnapshot(totalSold: number, demandMultiplier: number, txVelocity: number, volume24h: number) {
  const price = getSharePrice(totalSold, demandMultiplier);
  const phase = getPhase(totalSold);
  await db.insert(priceHistoryTable).values({
    price: String(price),
    demandMultiplier: String(demandMultiplier),
    totalSold: String(totalSold),
    phase,
    txVelocity: String(txVelocity),
    volume24h: String(volume24h),
  });
}

router.get("/price", async (req, res) => {
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
  const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
  const price = getSharePrice(totalSold, demandMultiplier);
  const nextPhasePrice = getNextPhasePrice(totalSold);
  const sharesUntilNext = getSharesUntilNextPhase(totalSold);
  const currentPhase = getPhase(totalSold);
  const scarcityPercentage = (totalSold / PUBLIC_SUPPLY) * 100;
  res.json({
    currentPrice: price,
    basePrice: getSharePrice(totalSold, 1.0),
    demandMultiplier,
    totalSold,
    totalSupply: TOTAL_SUPPLY,
    publicSupply: PUBLIC_SUPPLY,
    nextTierAt: currentPhase * PHASE_SIZE,
    nextTierPrice: nextPhasePrice,
    sharesUntilNext,
    tier: currentPhase,
    phase: currentPhase,
    scarcityPercentage: Math.min(scarcityPercentage, 100),
  });
});

router.get("/phases", async (req, res) => {
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
  const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
  const currentPhase = getPhase(totalSold);
  const currentPrice = getSharePrice(totalSold, demandMultiplier);

  const phases = getPhasePrices().map((p) => ({
    phase: p.phase,
    price: p.price,
    sharesStart: (p.phase - 1) * PHASE_SIZE,
    sharesEnd: p.phase * PHASE_SIZE,
  }));

  res.json({
    phases,
    currentPhase,
    currentPrice,
    totalSold,
  });
});

router.get("/price-history", async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
  const history = await db
    .select()
    .from(priceHistoryTable)
    .orderBy(desc(priceHistoryTable.recordedAt))
    .limit(limit);

  res.json({
    history: history.reverse().map((h) => ({
      price: parseFloat(h.price as string),
      demandMultiplier: parseFloat(h.demandMultiplier as string),
      totalSold: parseFloat(h.totalSold as string),
      phase: h.phase,
      recordedAt: h.recordedAt,
    })),
  });
});

router.get("/demand", async (req, res) => {
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
  const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
  const basePrice = getSharePrice(totalSold, 1.0);
  const boostedPrice = getSharePrice(totalSold, demandMultiplier);
  const priceBoostPercentage = ((boostedPrice - basePrice) / basePrice) * 100;

  res.json({
    demandMultiplier,
    txVelocity,
    volume24h,
    uniqueBuyers,
    boostedPrice,
    basePrice,
    priceBoostPercentage,
  });
});

router.get("/balance", requireAuth, async (req: AuthRequest, res) => {
  const balances = await db
    .select()
    .from(shareBalancesTable)
    .where(eq(shareBalancesTable.userId, req.userId!))
    .limit(1);
  if (balances.length === 0) {
    res.json({ shares: 0, valueInNaira: 0, miningRewardsEarned: 0, totalEarned: 0 });
    return;
  }
  const b = balances[0];
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
  const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
  const price = getSharePrice(totalSold, demandMultiplier);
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
    const wallets = await db
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, req.userId!))
      .limit(1);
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
    const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
    const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
    const price = getSharePrice(totalSold, demandMultiplier);
    const fee = amount * PLATFORM_FEE;
    const netAmount = amount - fee;
    const sharesAmount = netAmount / price;
    await db
      .update(walletsTable)
      .set({ balance: String(balance - amount) })
      .where(eq(walletsTable.userId, req.userId!));
    const shareBalances = await db
      .select()
      .from(shareBalancesTable)
      .where(eq(shareBalancesTable.userId, req.userId!))
      .limit(1);
    let newShareBalance = sharesAmount;
    if (shareBalances.length > 0) {
      const current = parseFloat(shareBalances[0].shares as string);
      newShareBalance = current + sharesAmount;
      await db
        .update(shareBalancesTable)
        .set({
          shares: String(newShareBalance),
          totalEarned: String(parseFloat(shareBalances[0].totalEarned as string) + sharesAmount),
        })
        .where(eq(shareBalancesTable.userId, req.userId!));
    } else {
      await db.insert(shareBalancesTable).values({
        userId: req.userId!,
        shares: String(sharesAmount),
        totalEarned: String(sharesAmount),
      });
    }
    const newTotalSold = totalSold + sharesAmount;
    // 5% platform fee goes to admin pool
    const buyPool = parseFloat(globalState.generalPool as string) + fee;
    await db
      .update(globalShareStateTable)
      .set({ totalSold: String(newTotalSold), generalPool: String(buyPool) })
      .where(eq(globalShareStateTable.id, globalState.id));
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
      description: `Converted ₦${Number(amount).toLocaleString()} to ${sharesAmount.toFixed(4)} AG Shares`,
      status: "success",
    });
    // Transaction bonus — auto-award extra AG shares based on scarcity index
    const bonusRate = getTransactionBonusRate(newTotalSold);
    const bonusNaira = amount * bonusRate;
    const bonusShares = bonusRate > 0 ? bonusNaira / price : 0;
    if (bonusShares > 0) {
      const latestBalance = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
      if (latestBalance.length > 0) {
        await db.update(shareBalancesTable).set({
          shares: String(parseFloat(latestBalance[0].shares as string) + bonusShares),
          totalEarned: String(parseFloat(latestBalance[0].totalEarned as string) + bonusShares),
        }).where(eq(shareBalancesTable.userId, req.userId!));
      }
      await db.update(globalShareStateTable).set({ totalSold: String(newTotalSold + bonusShares) })
        .where(eq(globalShareStateTable.id, globalState.id));
      await db.insert(shareTransactionsTable).values({
        userId: req.userId!,
        type: "earn",
        shares: String(bonusShares),
        nairaAmount: String(bonusNaira),
        sharePrice: String(price),
      });
    }
    // Record price snapshot after buy
    const newMetrics = await getDemandMetrics();
    const newMultiplier = calculateDemandMultiplier(newMetrics.txVelocity, newMetrics.volume24h, newMetrics.uniqueBuyers);
    await recordPriceSnapshot(newTotalSold, newMultiplier, newMetrics.txVelocity, newMetrics.volume24h);
    const finalShareBalance = newShareBalance + bonusShares;
    res.json({
      success: true,
      sharesAmount,
      bonusShares,
      bonusRate,
      nairaAmount: amount,
      sharePrice: price,
      fee,
      newShareBalance: finalShareBalance,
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
    if (!amount || Number(amount) <= 0) {
      res.status(400).json({ error: "Amount must be greater than 0" });
      return;
    }
    const shareBalances = await db
      .select()
      .from(shareBalancesTable)
      .where(eq(shareBalancesTable.userId, req.userId!))
      .limit(1);
    if (shareBalances.length === 0 || parseFloat(shareBalances[0].shares as string) < amount) {
      res.status(400).json({ error: "Insufficient AG Shares" });
      return;
    }
    const globalState = await getGlobalState();
    const totalSold = parseFloat(globalState.totalSold as string);
    const { txVelocity, volume24h, uniqueBuyers } = await getDemandMetrics();
    const demandMultiplier = calculateDemandMultiplier(txVelocity, volume24h, uniqueBuyers);
    const price = getSharePrice(totalSold, demandMultiplier);
    const nairaAmount  = amount * price;
    const fee          = nairaAmount * PLATFORM_FEE;   // 5% platform fee → pool
    const legacyFee    = nairaAmount * LEGACY_FEE;     // 10% next-of-kin legacy → pool
    const netNaira     = nairaAmount - fee - legacyFee; // user receives 85%
    const currentShares = parseFloat(shareBalances[0].shares as string);
    const newShareBalance = currentShares - amount;
    await db
      .update(shareBalancesTable)
      .set({ shares: String(newShareBalance) })
      .where(eq(shareBalancesTable.userId, req.userId!));
    const wallets = await db
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, req.userId!))
      .limit(1);

    // Credit user wallet — independent of pool
    let newWalletBalance = netNaira;
    if (wallets.length > 0) {
      newWalletBalance = parseFloat(wallets[0].balance as string) + netNaira;
      await db
        .update(walletsTable)
        .set({ balance: String(newWalletBalance) })
        .where(eq(walletsTable.userId, req.userId!));
    }

    // 5% fee + 10% legacy both flow to admin pool
    const sellPool = parseFloat(globalState.generalPool as string) + fee + legacyFee;
    await db.update(globalShareStateTable)
      .set({ generalPool: String(sellPool) })
      .where(eq(globalShareStateTable.id, globalState.id));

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
      description: `Converted ${amount} AG Shares to ₦${netNaira.toLocaleString()} (5% fee + 10% legacy deducted)`,
      status: "success",
    });
    res.json({
      success: true,
      sharesAmount: amount,
      nairaAmount:  netNaira,
      sharePrice:   price,
      fee,
      legacyFee,
      newShareBalance,
      newWalletBalance,
    });
  } catch (err: any) {
    req.log.error({ err }, "Sell shares failed");
    res.status(500).json({ error: err.message || "Conversion failed" });
  }
});

router.get("/history", requireAuth, async (req: AuthRequest, res) => {
  const history = await db
    .select()
    .from(shareTransactionsTable)
    .where(eq(shareTransactionsTable.userId, req.userId!))
    .orderBy(desc(shareTransactionsTable.createdAt))
    .limit(50);
  res.json({
    history: history.map((h) => ({
      id: h.id,
      type: h.type,
      shares: parseFloat(h.shares as string),
      nairaAmount: parseFloat(h.nairaAmount as string),
      sharePrice: parseFloat(h.sharePrice as string),
      createdAt: h.createdAt,
    })),
  });
});

export default router;
