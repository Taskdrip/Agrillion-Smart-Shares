import { Router } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  walletsTable,
  shareBalancesTable,
  transactionsTable,
  shareTransactionsTable,
  globalShareStateTable,
  kvStoreTable,
} from "@workspace/db";
import { eq, desc, sql, and, or, ilike } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";
import { getSharePrice, getPhase, getSharesUntilNextPhase, PHASE_SIZE } from "../lib/shares.js";
import { getVtuToken, isVtuEnabled } from "../lib/vtu-token.js";

const router = Router();

async function requireAdmin(req: AuthRequest, res: any, next: any) {
  requireAuth(req, res, async () => {
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (users.length === 0 || !users[0].isAdmin) {
      res.status(403).json({ error: "Admin access required" });
      return;
    }
    next();
  });
}

// GET /admin/stats
router.get("/stats", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const users = await db.select().from(usersTable);
    const txs = await db.select().from(transactionsTable);
    const wallets = await db.select().from(walletsTable);
    const globalState = await db
      .select()
      .from(globalShareStateTable)
      .limit(1);
    const totalSold =
      globalState.length > 0
        ? parseFloat(globalState[0].totalSold as string)
        : 0;
    const liquidityPool =
      globalState.length > 0
        ? parseFloat(globalState[0].liquidityPool as string)
        : 0;
    const generalPool =
      globalState.length > 0
        ? parseFloat(globalState[0].generalPool as string)
        : 0;
    const totalWalletBalance = wallets.reduce(
      (sum, w) => sum + parseFloat(w.balance as string),
      0
    );
    const totalRevenue = txs
      .filter((t) => t.type === "fund")
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalAirtime = txs
      .filter((t) => t.type === "airtime")
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalData = txs
      .filter((t) => t.type === "data")
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const totalBills = txs
      .filter((t) => t.type === "bill")
      .reduce((sum, t) => sum + parseFloat(t.amount as string), 0);
    const sharePrice = getSharePrice(totalSold);
    const currentPhase = getPhase(totalSold);
    const sharesRemainingInPhase = getSharesUntilNextPhase(totalSold);
    const phaseProgress = Math.round(((PHASE_SIZE - sharesRemainingInPhase) / PHASE_SIZE) * 100);

    // Transactions in last 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentTxCount = txs.filter(
      (t) => new Date(t.createdAt) >= sevenDaysAgo
    ).length;

    // New users in last 7 days
    const recentUsers = users.filter(
      (u) => new Date(u.createdAt) >= sevenDaysAgo
    ).length;

    res.json({
      totalUsers: users.length,
      recentNewUsers: recentUsers,
      totalRevenue,
      totalTransactions: txs.length,
      recentTransactions: recentTxCount,
      totalSharesSold: totalSold,
      currentSharePrice: sharePrice,
      currentPhase,
      phaseProgress,
      liquidityPool,
      generalPool,
      totalWalletBalance,
      totalAirtimeSold: totalAirtime,
      totalDataSold: totalData,
      totalBillsPaid: totalBills,
      adminCount: users.filter((u) => u.isAdmin).length,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get stats failed");
    res.status(500).json({ error: "Failed to get stats" });
  }
});

// GET /admin/users
router.get("/users", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const { search, page = "1", limit = "50" } = req.query as Record<
      string,
      string
    >;
    const pageNum = parseInt(page);
    const limitNum = Math.min(parseInt(limit), 200);
    const offset = (pageNum - 1) * limitNum;

    let usersQuery = db.select().from(usersTable);
    let users;
    if (search) {
      users = await db
        .select()
        .from(usersTable)
        .where(
          or(
            ilike(usersTable.name, `%${search}%`),
            ilike(usersTable.email!, `%${search}%`),
            ilike(usersTable.phone!, `%${search}%`)
          )
        )
        .orderBy(desc(usersTable.createdAt))
        .limit(limitNum)
        .offset(offset);
    } else {
      users = await db
        .select()
        .from(usersTable)
        .orderBy(desc(usersTable.createdAt))
        .limit(limitNum)
        .offset(offset);
    }

    const allCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(usersTable);

    const result = await Promise.all(
      users.map(async (u) => {
        const wallets = await db
          .select()
          .from(walletsTable)
          .where(eq(walletsTable.userId, u.id))
          .limit(1);
        const shares = await db
          .select()
          .from(shareBalancesTable)
          .where(eq(shareBalancesTable.userId, u.id))
          .limit(1);
        const txCount = await db
          .select({ count: sql<number>`count(*)` })
          .from(transactionsTable)
          .where(eq(transactionsTable.userId, u.id));
        return {
          id: u.id,
          agId: `AG-${String(u.id).padStart(6, "0")}`,
          name: u.name,
          email: u.email,
          phone: u.phone,
          referralCode: u.referralCode,
          walletBalance:
            wallets.length > 0 ? parseFloat(wallets[0].balance as string) : 0,
          shareBalance:
            shares.length > 0 ? parseFloat(shares[0].shares as string) : 0,
          totalTransactions: Number(txCount[0]?.count ?? 0),
          isAdmin: u.isAdmin,
          createdAt: u.createdAt,
        };
      })
    );
    res.json({
      users: result,
      total: Number(allCount[0]?.count ?? 0),
      page: pageNum,
      limit: limitNum,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get users failed");
    res.status(500).json({ error: "Failed to get users" });
  }
});

// PUT /admin/users/:id — toggle admin, update name/email/phone
router.put("/users/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    const { isAdmin, name, email, phone } = req.body as {
      isAdmin?: boolean;
      name?: string;
      email?: string;
      phone?: string;
    };

    const updates: Record<string, any> = {};
    if (typeof isAdmin === "boolean") updates.isAdmin = isAdmin;
    if (name) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (phone !== undefined) updates.phone = phone;

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    await db.update(usersTable).set(updates).where(eq(usersTable.id, id));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Admin update user failed");
    res.status(500).json({ error: "Failed to update user" });
  }
});

// POST /admin/users/:id/fund — credit a user's wallet
router.post(
  "/users/:id/fund",
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      const { amount, note } = req.body as { amount: number; note?: string };
      if (!amount || amount <= 0) {
        res.status(400).json({ error: "Amount must be positive" });
        return;
      }

      const wallets = await db
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, userId))
        .limit(1);
      if (wallets.length === 0) {
        res.status(404).json({ error: "User wallet not found" });
        return;
      }

      const newBalance =
        parseFloat(wallets[0].balance as string) + amount;
      await db
        .update(walletsTable)
        .set({ balance: newBalance.toFixed(2) })
        .where(eq(walletsTable.userId, userId));

      await db.insert(transactionsTable).values({
        userId,
        type: "fund",
        amount: amount.toFixed(2),
        description: note || `Admin credit — ₦${amount.toLocaleString()}`,
        status: "success",
        reference: `admin-fund-${Date.now()}`,
      });

      res.json({ success: true, newBalance });
    } catch (err) {
      req.log.error({ err }, "Admin fund user failed");
      res.status(500).json({ error: "Failed to fund user" });
    }
  }
);

// DELETE /admin/users/:id
router.delete("/users/:id", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    // Don't allow self-deletion
    if (id === req.userId) {
      res.status(400).json({ error: "Cannot delete your own account" });
      return;
    }
    await db.delete(transactionsTable).where(eq(transactionsTable.userId, id));
    await db
      .delete(shareBalancesTable)
      .where(eq(shareBalancesTable.userId, id));
    await db.delete(walletsTable).where(eq(walletsTable.userId, id));
    await db.delete(usersTable).where(eq(usersTable.id, id));
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Admin delete user failed");
    res.status(500).json({ error: "Failed to delete user" });
  }
});

// GET /admin/transactions
router.get(
  "/transactions",
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const {
        type,
        userId,
        page = "1",
        limit = "50",
      } = req.query as Record<string, string>;
      const pageNum = parseInt(page);
      const limitNum = Math.min(parseInt(limit), 200);
      const offset = (pageNum - 1) * limitNum;

      let txs: any[];
      const conditions: any[] = [];
      if (type) conditions.push(eq(transactionsTable.type, type));
      if (userId)
        conditions.push(eq(transactionsTable.userId, parseInt(userId)));

      if (conditions.length > 0) {
        txs = await db
          .select()
          .from(transactionsTable)
          .where(and(...conditions))
          .orderBy(desc(transactionsTable.createdAt))
          .limit(limitNum)
          .offset(offset);
      } else {
        txs = await db
          .select()
          .from(transactionsTable)
          .orderBy(desc(transactionsTable.createdAt))
          .limit(limitNum)
          .offset(offset);
      }

      const countRes = await db
        .select({ count: sql<number>`count(*)` })
        .from(transactionsTable);

      // Enrich with user name
      const userIds = [...new Set(txs.map((t) => t.userId))];
      const userMap: Record<number, string> = {};
      if (userIds.length > 0) {
        const usrs = await db
          .select({ id: usersTable.id, name: usersTable.name })
          .from(usersTable)
          .where(
            sql`${usersTable.id} = ANY(${sql.raw(
              "ARRAY[" + userIds.join(",") + "]::int[]"
            )})`
          );
        usrs.forEach((u) => (userMap[u.id] = u.name));
      }

      const result = txs.map((t) => ({
        ...t,
        amount: parseFloat(t.amount),
        userName: userMap[t.userId] || `User #${t.userId}`,
        agId: `AG-${String(t.userId).padStart(6, "0")}`,
      }));

      res.json({
        transactions: result,
        total: Number(countRes[0]?.count ?? 0),
        page: pageNum,
        limit: limitNum,
      });
    } catch (err) {
      req.log.error({ err }, "Admin get transactions failed");
      res.status(500).json({ error: "Failed to get transactions" });
    }
  }
);

// GET /admin/share-transactions
router.get(
  "/share-transactions",
  requireAdmin,
  async (req: AuthRequest, res) => {
    try {
      const { page = "1", limit = "50" } = req.query as Record<string, string>;
      const pageNum = parseInt(page);
      const limitNum = Math.min(parseInt(limit), 200);
      const offset = (pageNum - 1) * limitNum;

      const txs = await db
        .select()
        .from(shareTransactionsTable)
        .orderBy(desc(shareTransactionsTable.createdAt))
        .limit(limitNum)
        .offset(offset);

      const countRes = await db
        .select({ count: sql<number>`count(*)` })
        .from(shareTransactionsTable);

      const userIds = [...new Set(txs.map((t) => t.userId))];
      const userMap: Record<number, string> = {};
      if (userIds.length > 0) {
        const usrs = await db
          .select({ id: usersTable.id, name: usersTable.name })
          .from(usersTable)
          .where(
            sql`${usersTable.id} = ANY(${sql.raw(
              "ARRAY[" + userIds.join(",") + "]::int[]"
            )})`
          );
        usrs.forEach((u) => (userMap[u.id] = u.name));
      }

      const result = txs.map((t) => ({
        ...t,
        shares: parseFloat(t.shares as string),
        nairaAmount: parseFloat(t.nairaAmount as string),
        sharePrice: parseFloat(t.sharePrice as string),
        userName: userMap[t.userId] || `User #${t.userId}`,
        agId: `AG-${String(t.userId).padStart(6, "0")}`,
      }));

      res.json({
        transactions: result,
        total: Number(countRes[0]?.count ?? 0),
        page: pageNum,
        limit: limitNum,
      });
    } catch (err) {
      req.log.error({ err }, "Admin get share transactions failed");
      res.status(500).json({ error: "Failed to get share transactions" });
    }
  }
);

// GET /admin/share-state
router.get("/share-state", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const globalState = await db
      .select()
      .from(globalShareStateTable)
      .limit(1);
    if (globalState.length === 0) {
      res.json({ totalSold: 0, liquidityPool: 0, shareDemand: 0 });
      return;
    }
    const g = globalState[0];
    const totalSold = parseFloat(g.totalSold as string);
    const currentPhase = getPhase(totalSold);
    const sharesRemainingInPhase = getSharesUntilNextPhase(totalSold);
    const phaseProgress = Math.round(((PHASE_SIZE - sharesRemainingInPhase) / PHASE_SIZE) * 100);
    res.json({
      totalSold,
      liquidityPool: parseFloat(g.liquidityPool as string),
      shareDemand: parseFloat(g.shareDemand as string),
      currentPrice: getSharePrice(totalSold),
      currentPhase,
      phaseProgress,
      sharesInPhase: PHASE_SIZE,
      sharesRemainingInPhase,
      updatedAt: g.updatedAt,
    });
  } catch (err) {
    req.log.error({ err }, "Admin get share state failed");
    res.status(500).json({ error: "Failed to get share state" });
  }
});

// ─── VTU.ng Token Status (admin only) ────────────────────────────────────────

router.get("/vtu-token-status", requireAdmin, async (req: AuthRequest, res) => {
  try {
    const [expRow] = await db
      .select()
      .from(kvStoreTable)
      .where(eq(kvStoreTable.key, "vtu_ng_token_expiry"))
      .limit(1);

    const expiresAt = expRow?.value ? parseInt(expRow.value, 10) : 0;
    const now = Date.now();
    const msLeft = expiresAt - now;
    const hoursLeft = Math.round(msLeft / 3_600_000);
    const daysLeft  = Math.round(msLeft / 86_400_000 * 10) / 10;
    const tokenSnippet = getVtuToken()
      ? getVtuToken().slice(0, 20) + "..." + getVtuToken().slice(-10)
      : null;

    res.json({
      enabled: isVtuEnabled(),
      hasToken: Boolean(getVtuToken()),
      tokenSnippet,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
      hoursLeft: expiresAt ? hoursLeft : null,
      daysLeft: expiresAt ? daysLeft : null,
      expired: expiresAt ? now > expiresAt : null,
    });
  } catch (err) {
    req.log.error({ err }, "Admin VTU token status failed");
    res.status(500).json({ error: "Failed to get VTU token status" });
  }
});

export default router;
