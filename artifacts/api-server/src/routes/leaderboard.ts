import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, shareBalancesTable, transactionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";

const router = Router();

function getBadge(rank: number): string {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  if (rank <= 10) return "⭐";
  if (rank <= 25) return "🌟";
  return "💫";
}

router.get("/", async (req, res) => {
  try {
    const shareBalances = await db.select({
      userId: shareBalancesTable.userId,
      shares: shareBalancesTable.shares,
    }).from(shareBalancesTable).orderBy(desc(shareBalancesTable.shares)).limit(20);

    const leaderboard = await Promise.all(
      shareBalances.map(async (b, i) => {
        const users = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, b.userId)).limit(1);
        const txCount = await db.select({ id: transactionsTable.id }).from(transactionsTable).where(eq(transactionsTable.userId, b.userId));
        return {
          rank: i + 1,
          name: users[0]?.name || "Anonymous",
          shares: parseFloat(b.shares as string),
          totalTransactions: txCount.length,
          badge: getBadge(i + 1),
        };
      })
    );
    res.json({ leaderboard });
  } catch (err) {
    req.log.error({ err }, "Get leaderboard failed");
    res.status(500).json({ error: "Failed to get leaderboard" });
  }
});

export default router;
