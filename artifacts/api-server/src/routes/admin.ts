import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, walletsTable, shareBalancesTable, transactionsTable, globalShareStateTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice } from "../lib/shares.js";

const router = Router();

async function requireAdmin(req: AuthRequest, res: any, next: any) {
  requireAuth(req, res, async () => {
    const users = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (users.length === 0 || !users[0].isAdmin) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    next();
  });
}

router.get("/users", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const users = await db.select().from(usersTable);
    const result = await Promise.all(
      users.map(async u => {
        const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, u.id)).limit(1);
        const shares = await db.select().from(shareBalancesTable).where(eq(shareBalancesTable.userId, u.id)).limit(1);
        const txs = await db.select({ id: transactionsTable.id }).from(transactionsTable).where(eq(transactionsTable.userId, u.id));
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          phone: u.phone,
          walletBalance: wallets.length > 0 ? parseFloat(wallets[0].balance as string) : 0,
          shareBalance: shares.length > 0 ? parseFloat(shares[0].shares as string) : 0,
          totalTransactions: txs.length,
          isAdmin: u.isAdmin,
          createdAt: u.createdAt,
        };
      })
    );
    res.json({ users: result, total: result.length });
  } catch (err) {
    req.log.error({ err }, "Admin get users failed");
    res.status(500).json({ error: "Failed to get users" });
  }
});

router.get("/stats", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const users = await db.select().from(usersTable);
    const txs = await db.select().from(transactionsTable);
    const wallets = await db.select().from(walletsTable);
    const globalState = await db.select().from(globalShareStateTable).limit(1);
    const totalSold = globalState.length > 0 ? parseFloat(globalState[0].totalSold as string) : 0;
    const liquidityPool = globalState.length > 0 ? parseFloat(globalState[0].liquidityPool as string) : 0;
    const totalRevenue = txs.filter(t => t.type === "fund").reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalAirtime = txs.filter(t => t.type === "airtime").reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalData = txs.filter(t => t.type === "data").reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalBills = txs.filter(t => t.type === "bill").reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    res.json({
      totalUsers: users.length,
      totalRevenue,
      totalTransactions: txs.length,
      totalSharesSold: totalSold,
      currentSharePrice: getSharePrice(totalSold),
      liquidityPool,
      totalAirtimeSold: totalAirtime,
      totalDataSold: totalData,
      totalBillsPaid: totalBills,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get stats failed");
    res.status(500).json({ error: "Failed to get stats" });
  }
});

export default router;
