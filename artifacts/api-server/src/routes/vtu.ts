import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, shareBalancesTable, globalShareStateTable, shareTransactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getTransactionBonusRate, getVtuDiscount, CASHBACK_RATE, DAILY_LIMIT } from "../lib/shares.js";

const router = Router();

const DATA_PLANS: Record<string, Array<{ code: string; name: string; amount: number; validity: string }>> = {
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

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

async function processVtuPurchase(userId: number, amount: number, type: string, description: string, payWithShares: boolean) {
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
    const newDailySpent = dailySpent + amount;
    await db.update(walletsTable).set({
      balance: String(newBalance),
      cashback: String(parseFloat(wallet.cashback as string) + cashback),
      dailySpent: String(newDailySpent),
    }).where(eq(walletsTable.userId, userId));
  }
  const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  if (shareBalances.length > 0) {
    const currentShares = parseFloat(shareBalances[0].shares as string);
    const currentTotal = parseFloat(shareBalances[0].totalEarned as string);
    await db.update(shareBalancesTable).set({
      shares: String(currentShares + sharesEarned),
      totalEarned: String(currentTotal + sharesEarned),
    }).where(eq(shareBalancesTable.userId, userId));
    await db.insert(shareTransactionsTable).values({
      userId,
      type: "earn",
      shares: String(sharesEarned),
      nairaAmount: String(discount),
      sharePrice: String(sharePrice),
    });
  }
  const newTotalSold = totalSold + sharesEarned;
  await db.update(globalShareStateTable).set({
    totalSold: String(newTotalSold),
    shareDemand: String(parseFloat(globalState.shareDemand as string) + amount),
  }).where(eq(globalShareStateTable.id, globalState.id));
  await db.insert(transactionsTable).values({
    userId,
    type,
    amount: String(amount),
    description,
    status: "success",
  });
  // Transaction bonus — auto-award extra AG shares based on scarcity index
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
        userId,
        type: "earn",
        shares: String(bonusShares),
        nairaAmount: String(bonusNaira),
        sharePrice: String(sharePrice),
      });
    }
  }
  const updatedShareBalance = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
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
    newShareBalance: updatedShareBalance.length > 0 ? parseFloat(updatedShareBalance[0].shares as string) : 0,
  };
}

router.get("/data-plans", async (req, res) => {
  const { network } = req.query;
  const plans = DATA_PLANS[network as string] || [];
  res.json({ plans });
});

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
      `${network.toUpperCase()} airtime of ₦${amount.toLocaleString()} to ${phone}`,
      payWithShares || false
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Buy airtime failed");
    res.status(400).json({ error: err.message || "Failed to buy airtime" });
  }
});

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
      `${network.toUpperCase()} data bundle for ${phone}`,
      payWithShares || false
    );
    res.json(result);
  } catch (err: any) {
    req.log.error({ err }, "Buy data failed");
    res.status(400).json({ error: err.message || "Failed to buy data" });
  }
});

export default router;
