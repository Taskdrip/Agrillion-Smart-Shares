import { Router } from "express";
import { db } from "@workspace/db";
import { globalShareStateTable, walletsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";

const router = Router();

async function getGlobalState() {
  const states = await db.select().from(globalShareStateTable).limit(1);
  if (states.length > 0) return states[0];
  const [s] = await db.insert(globalShareStateTable).values({}).returning();
  return s;
}

router.get("/", async (req, res) => {
  const state = await getGlobalState();
  res.json({
    totalBalance: parseFloat(state.liquidityPool as string),
    shareDemand: parseFloat(state.shareDemand as string),
    priceStability: 85,
    myContribution: 0,
  });
});

router.post("/add", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount } = req.body;
    if (!amount || amount < 1000) {
      res.status(400).json({ error: "Minimum liquidity contribution is ₦1,000" });
      return;
    }
    const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, req.userId!)).limit(1);
    if (wallets.length === 0 || parseFloat(wallets[0].balance as string) < amount) {
      res.status(400).json({ error: "Insufficient balance" });
      return;
    }
    const newBalance = parseFloat(wallets[0].balance as string) - amount;
    await db.update(walletsTable).set({ balance: String(newBalance) }).where(eq(walletsTable.userId, req.userId!));
    const state = await getGlobalState();
    const newPool = parseFloat(state.liquidityPool as string) + amount;
    await db.update(globalShareStateTable).set({ liquidityPool: String(newPool) }).where(eq(globalShareStateTable.id, state.id));
    await db.insert(transactionsTable).values({
      userId: req.userId!,
      type: "fund",
      amount: String(amount),
      description: `Added ₦${amount.toLocaleString()} to liquidity pool`,
      status: "success",
    });
    res.json({
      totalBalance: newPool,
      shareDemand: parseFloat(state.shareDemand as string),
      priceStability: 87,
      myContribution: amount,
    });
  } catch (err: any) {
    req.log.error({ err }, "Add liquidity failed");
    res.status(500).json({ error: "Failed to add liquidity" });
  }
});

export default router;
