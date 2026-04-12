import { Router } from "express";
import { db } from "@workspace/db";
import { referralsTable, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";

const router = Router();

router.get("/stats", requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = await db.select().from(usersTable).where(eq(usersTable.id, req.userId!)).limit(1);
    if (user.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const refs = await db.select({
      id: referralsTable.id,
      referredId: referralsTable.referredId,
      status: referralsTable.status,
      createdAt: referralsTable.createdAt,
    }).from(referralsTable).where(eq(referralsTable.referrerId, req.userId!));
    const referredUsers = await Promise.all(
      refs.map(r => db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, r.referredId)).limit(1))
    );
    const completed = refs.filter(r => r.status === "completed").length;
    const pending   = refs.filter(r => r.status === "pending").length;
    // 1 AG Share per completed referral (referral must transact to qualify)
    const totalSharesEarned = completed * 1;
    res.json({
      totalReferrals: refs.length,
      completedReferrals: completed,
      pendingReferrals: pending,
      totalSharesEarned,
      referralCode: user[0].referralCode,
      referrals: refs.map((r, i) => ({
        name: referredUsers[i]?.[0]?.name || "Unknown",
        joinedAt: r.createdAt,
        status: r.status,
      })),
    });
  } catch (err) {
    req.log.error({ err }, "Get referral stats failed");
    res.status(500).json({ error: "Failed to get referral stats" });
  }
});

router.post("/apply", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { code } = req.body;
    if (!code) {
      res.status(400).json({ error: "Referral code is required" });
      return;
    }
    const referrer = await db.select().from(usersTable).where(eq(usersTable.referralCode, code)).limit(1);
    if (referrer.length === 0) {
      res.status(400).json({ error: "Invalid referral code" });
      return;
    }
    if (referrer[0].id === req.userId) {
      res.status(400).json({ error: "Cannot use your own referral code" });
      return;
    }
    res.json({ success: true, message: "Referral code applied successfully" });
  } catch (err) {
    req.log.error({ err }, "Apply referral failed");
    res.status(500).json({ error: "Failed to apply referral" });
  }
});

export default router;
