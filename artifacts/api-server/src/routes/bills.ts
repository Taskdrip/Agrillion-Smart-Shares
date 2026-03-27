import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, shareBalancesTable, globalShareStateTable, shareTransactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getTransactionBonusRate, DISCOUNT_RATE, CASHBACK_RATE, DAILY_LIMIT } from "../lib/shares.js";

const router = Router();

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

async function processBillPayment(userId: number, amount: number, type: string, description: string, payWithShares: boolean) {
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
  if (wallets.length === 0) throw new Error("Wallet not found");
  const wallet = wallets[0];
  const balance = parseFloat(wallet.balance as string);
  const globalState = await getGlobalState();
  const totalSold = parseFloat(globalState.totalSold as string);
  const sharePrice = getSharePrice(totalSold);
  const discount = amount * DISCOUNT_RATE;
  const cashback = amount * CASHBACK_RATE;
  const sharesEarned = discount / sharePrice;
  let newBalance = balance;
  if (payWithShares) {
    const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
    if (!shareBalances.length) throw new Error("Share balance not found");
    const shares = parseFloat(shareBalances[0].shares as string);
    const sharesNeeded = amount / sharePrice;
    if (shares < sharesNeeded) throw new Error("Insufficient AG Shares");
    await db.update(shareBalancesTable).set({ shares: String(shares - sharesNeeded) }).where(eq(shareBalancesTable.userId, userId));
  } else {
    if (balance < amount) throw new Error("Insufficient balance");
    newBalance = balance - amount;
    await db.update(walletsTable).set({
      balance: String(newBalance),
      cashback: String(parseFloat(wallet.cashback as string) + cashback),
    }).where(eq(walletsTable.userId, userId));
  }
  const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, userId)).limit(1);
  if (shareBalances.length > 0) {
    await db.update(shareBalancesTable).set({
      shares: String(parseFloat(shareBalances[0].shares as string) + sharesEarned),
      totalEarned: String(parseFloat(shareBalances[0].totalEarned as string) + sharesEarned),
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
  return { success: true, message: `${description} successful!`, discount, cashback, sharesEarned, bonusShares, bonusRate };
}

router.post("/electricity", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { disco, meterNumber, amount, meterType, payWithShares } = req.body;
    if (!disco || !meterNumber || !amount || !meterType) {
      res.status(400).json({ error: "All fields are required" });
      return;
    }
    const token = Math.random().toString(36).substring(2, 18).toUpperCase();
    const result = await processBillPayment(
      req.userId!,
      amount,
      "bill",
      `${disco.toUpperCase()} electricity for meter ${meterNumber} (${meterType})`,
      payWithShares || false
    );
    res.json({ ...result, token });
  } catch (err: any) {
    req.log.error({ err }, "Electricity payment failed");
    res.status(400).json({ error: err.message || "Payment failed" });
  }
});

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
      payWithShares || false
    );
    res.json({ ...result, token: undefined });
  } catch (err: any) {
    req.log.error({ err }, "TV payment failed");
    res.status(400).json({ error: err.message || "Payment failed" });
  }
});

export default router;
