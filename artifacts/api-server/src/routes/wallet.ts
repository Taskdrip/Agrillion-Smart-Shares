import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable, globalShareStateTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { DAILY_LIMIT } from "../lib/shares.js";

async function getGlobalState() {
  const rows = await db.select().from(globalShareStateTable).limit(1);
  if (rows.length > 0) return rows[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

const router = Router();

async function getOrCreateWallet(userId: number) {
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
  if (wallets.length > 0) return wallets[0];
  const [w] = await db.insert(walletsTable).values({ userId }).returning();
  return w;
}

router.get("/", requireAuth, async (req: AuthRequest, res) => {
  try {
    const wallet = await getOrCreateWallet(req.userId!);
    const now = new Date();
    const resetAt = new Date(wallet.dailyResetAt as Date);
    let dailySpent = parseFloat(wallet.dailySpent as string);
    if (now.getDate() !== resetAt.getDate() || now.getMonth() !== resetAt.getMonth()) {
      await db.update(walletsTable).set({ dailySpent: "0", dailyResetAt: now }).where(eq(walletsTable.userId, req.userId!));
      dailySpent = 0;
    }
    res.json({
      balance: parseFloat(wallet.balance as string),
      cashback: parseFloat(wallet.cashback as string),
      totalDeposited: parseFloat(wallet.totalDeposited as string),
      totalWithdrawn: parseFloat(wallet.totalWithdrawn as string),
      dailySpent,
      dailyLimit: DAILY_LIMIT,
    });
  } catch (err) {
    req.log.error({ err }, "Get wallet failed");
    res.status(500).json({ error: "Failed to get wallet" });
  }
});

router.post("/fund", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount < 100) {
      res.status(400).json({ error: "Minimum fund amount is ₦100" });
      return;
    }
    const wallet = await getOrCreateWallet(req.userId!);
    const newBalance   = parseFloat(wallet.balance as string) + amount;
    const newDeposited = parseFloat(wallet.totalDeposited as string) + amount;
    await db.update(walletsTable).set({
      balance: String(newBalance),
      totalDeposited: String(newDeposited),
    }).where(eq(walletsTable.userId, req.userId!));

    // All deposited money flows into the general pool
    const state    = await getGlobalState();
    const newPool  = parseFloat(state.generalPool as string) + amount;
    await db.update(globalShareStateTable)
      .set({ generalPool: String(newPool) })
      .where(eq(globalShareStateTable.id, state.id));

    await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "fund",
      amount: String(amount),
      description: `Wallet funded with ₦${amount.toLocaleString()}`,
      status: "success",
    });
    res.json({
      balance: newBalance,
      cashback: parseFloat(wallet.cashback as string),
      totalDeposited: newDeposited,
      totalWithdrawn: parseFloat(wallet.totalWithdrawn as string),
      dailySpent: parseFloat(wallet.dailySpent as string),
      dailyLimit: DAILY_LIMIT,
    });
  } catch (err) {
    req.log.error({ err }, "Fund wallet failed");
    res.status(500).json({ error: "Failed to fund wallet" });
  }
});

router.post("/withdraw", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount, bankAccount, bankCode } = req.body;
    if (!amount || amount < 100) {
      res.status(400).json({ error: "Minimum withdrawal is ₦100" });
      return;
    }
    const wallet = await getOrCreateWallet(req.userId!);
    const balance = parseFloat(wallet.balance as string);
    if (balance < amount) {
      res.status(400).json({ error: "Insufficient balance" });
      return;
    }

    // Check general pool has sufficient funds
    const state     = await getGlobalState();
    const poolBal   = parseFloat(state.generalPool as string);
    if (poolBal < amount) {
      res.status(400).json({ error: "Withdrawal temporarily unavailable — pool processing. Try again shortly." });
      return;
    }

    const newBalance   = balance - amount;
    const newWithdrawn = parseFloat(wallet.totalWithdrawn as string) + amount;
    await db.update(walletsTable).set({
      balance:        String(newBalance),
      totalWithdrawn: String(newWithdrawn),
    }).where(eq(walletsTable.userId, req.userId!));

    // Deduct from general pool
    await db.update(globalShareStateTable)
      .set({ generalPool: String(poolBal - amount) })
      .where(eq(globalShareStateTable.id, state.id));

    const [tx] = await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "withdraw",
      amount: String(amount),
      description: `Withdrawal of ₦${amount.toLocaleString()} to ${bankAccount || "account"}`,
      status: "pending",
    }).returning();
    res.json({
      success: true,
      transactionId: String(tx.id),
      amount,
      newBalance,
      message: "Withdrawal initiated successfully",
    });
  } catch (err) {
    req.log.error({ err }, "Withdraw failed");
    res.status(500).json({ error: "Withdrawal failed" });
  }
});

router.post("/transfer", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount, recipientPhone } = req.body;
    if (!amount || amount < 100) {
      res.status(400).json({ error: "Minimum transfer is ₦100" });
      return;
    }
    const wallet = await getOrCreateWallet(req.userId!);
    const balance = parseFloat(wallet.balance as string);
    if (balance < amount) {
      res.status(400).json({ error: "Insufficient balance" });
      return;
    }

    // Check general pool has sufficient funds
    const state   = await getGlobalState();
    const poolBal = parseFloat(state.generalPool as string);
    if (poolBal < amount) {
      res.status(400).json({ error: "Transfer temporarily unavailable — pool processing. Try again shortly." });
      return;
    }

    const newBalance = balance - amount;
    await db.update(walletsTable).set({ balance: String(newBalance) }).where(eq(walletsTable.userId, req.userId!));

    // Deduct from general pool
    await db.update(globalShareStateTable)
      .set({ generalPool: String(poolBal - amount) })
      .where(eq(globalShareStateTable.id, state.id));

    const [tx] = await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "withdraw",
      amount: String(amount),
      description: `Transfer of ₦${amount.toLocaleString()} to ${recipientPhone}`,
      status: "success",
    }).returning();
    res.json({
      success: true,
      transactionId: String(tx.id),
      amount,
      newBalance,
      message: "Transfer successful",
    });
  } catch (err) {
    req.log.error({ err }, "Transfer failed");
    res.status(500).json({ error: "Transfer failed" });
  }
});

router.get("/transactions", requireAuth, async (req: AuthRequest, res) => {
  try {
    const txs = await db.select().from(transactionsTable)
      .where(eq(transactionsTable.userId, req.userId!))
      .orderBy(desc(transactionsTable.createdAt))
      .limit(50);
    res.json({
      transactions: txs.map(t => ({
        id: t.id,
        type: t.type,
        amount: parseFloat(t.amount as string),
        description: t.description,
        status: t.status,
        createdAt: t.createdAt,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Get transactions failed");
    res.status(500).json({ error: "Failed to get transactions" });
  }
});

export default router;
