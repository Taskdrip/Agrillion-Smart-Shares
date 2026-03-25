import { Router } from "express";
import { db } from "@workspace/db";
import { spinsTable, walletsTable, shareBalancesTable, transactionsTable, globalShareStateTable, shareTransactionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice } from "../lib/shares.js";

const router = Router();

const PRIZES = [
  { prize: "₦50 Cashback", prizeType: "naira", amount: 50, weight: 15 },
  { prize: "₦100 Cashback", prizeType: "naira", amount: 100, weight: 10 },
  { prize: "₦200 Cashback", prizeType: "naira", amount: 200, weight: 5 },
  { prize: "0.01 AG Shares", prizeType: "shares", amount: 0.01, weight: 20 },
  { prize: "0.05 AG Shares", prizeType: "shares", amount: 0.05, weight: 10 },
  { prize: "0.1 AG Shares", prizeType: "shares", amount: 0.1, weight: 5 },
  { prize: "₦20 Cashback", prizeType: "cashback", amount: 20, weight: 20 },
  { prize: "Try Again!", prizeType: "none", amount: 0, weight: 15 },
];

function spinWheel() {
  const totalWeight = PRIZES.reduce((sum, p) => sum + p.weight, 0);
  let random = Math.random() * totalWeight;
  for (const prize of PRIZES) {
    random -= prize.weight;
    if (random <= 0) return prize;
  }
  return PRIZES[PRIZES.length - 1];
}

router.get("/status", requireAuth, async (req: AuthRequest, res) => {
  const spins = await db.select().from(spinsTable)
    .where(eq(spinsTable.userId, req.userId!))
    .orderBy(desc(spinsTable.spunAt))
    .limit(1);
  const allSpins = await db.select().from(spinsTable).where(eq(spinsTable.userId, req.userId!));
  let canSpin = true;
  let nextSpinAt: Date | undefined;
  let streak = 1;
  if (spins.length > 0) {
    const lastSpin = new Date(spins[0].spunAt as Date);
    const hoursSince = (new Date().getTime() - lastSpin.getTime()) / (1000 * 60 * 60);
    canSpin = hoursSince >= 24;
    if (!canSpin) {
      nextSpinAt = new Date(lastSpin.getTime() + 24 * 60 * 60 * 1000);
    }
    streak = spins[0].streak;
  }
  res.json({
    canSpin,
    nextSpinAt,
    totalSpins: allSpins.length,
    streak,
  });
});

router.post("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const spins = await db.select().from(spinsTable)
      .where(eq(spinsTable.userId, req.userId!))
      .orderBy(desc(spinsTable.spunAt))
      .limit(1);
    if (spins.length > 0) {
      const lastSpin = new Date(spins[0].spunAt as Date);
      const hoursSince = (new Date().getTime() - lastSpin.getTime()) / (1000 * 60 * 60);
      if (hoursSince < 24) {
        const nextSpinAt = new Date(lastSpin.getTime() + 24 * 60 * 60 * 1000);
        res.status(400).json({ error: "You can only spin once every 24 hours", nextSpinAt });
        return;
      }
    }
    const prize = spinWheel();
    const streak = spins.length > 0 ? spins[0].streak + 1 : 1;
    const nextSpinAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    let newBalance: number | undefined;
    if (prize.prizeType === "naira" || prize.prizeType === "cashback") {
      const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, req.userId!)).limit(1);
      if (wallets.length > 0) {
        const currentBalance = parseFloat(wallets[0].balance as string);
        newBalance = currentBalance + prize.amount;
        await db.update(walletsTable).set({ balance: String(newBalance) }).where(eq(walletsTable.userId, req.userId!));
        await db.insert(transactionsTable).values({
          userId: req.userId!,
          type: "spin",
          amount: String(prize.amount),
          description: `Spin wheel reward: ${prize.prize}`,
          status: "success",
        });
      }
    } else if (prize.prizeType === "shares") {
      const shareBalances = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, req.userId!)).limit(1);
      if (shareBalances.length > 0) {
        const currentShares = parseFloat(shareBalances[0].shares as string);
        await db.update(shareBalancesTable).set({
          shares: String(currentShares + prize.amount),
          totalEarned: String(parseFloat(shareBalances[0].totalEarned as string) + prize.amount),
        }).where(eq(shareBalancesTable.userId, req.userId!));
        const globalState = await db.select().from(globalShareStateTable).limit(1);
        if (globalState.length > 0) {
          await db.insert(shareTransactionsTable).values({
            userId: req.userId!,
            type: "earn",
            shares: String(prize.amount),
            nairaAmount: "0",
            sharePrice: String(getSharePrice(parseFloat(globalState[0].totalSold as string))),
          });
        }
      }
    }
    await db.insert(spinsTable).values({
      userId: req.userId!,
      prize: prize.prize,
      prizeType: prize.prizeType,
      amount: String(prize.amount),
      streak,
    });
    res.json({
      prize: prize.prize,
      prizeType: prize.prizeType,
      amount: prize.amount,
      newBalance,
      nextSpinAt,
    });
  } catch (err: any) {
    req.log.error({ err }, "Spin failed");
    res.status(500).json({ error: "Spin failed" });
  }
});

export default router;
