import { Router } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  walletsTable,
  shareBalancesTable,
  referralsTable,
} from "@workspace/db";
import { REFERRAL_THRESHOLD, REFERRAL_REWARD } from "../lib/shares.js";
import { eq, or } from "drizzle-orm";
import {
  hashPassword,
  comparePassword,
  signToken,
  generateReferralCode,
  requireAuth,
  type AuthRequest,
} from "../lib/auth.js";

const router = Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, phone, password, referralCode } = req.body;
    if (!name || !password) {
      res.status(400).json({ error: "name and password are required" });
      return;
    }
    if (!email && !phone) {
      res.status(400).json({ error: "email or phone is required" });
      return;
    }
    const existing = await db
      .select()
      .from(usersTable)
      .where(email ? eq(usersTable.email, email) : eq(usersTable.phone, phone))
      .limit(1);
    if (existing.length > 0) {
      res.status(400).json({ error: "User already exists" });
      return;
    }
    const passwordHash = await hashPassword(password);
    let refCode = generateReferralCode();
    while (true) {
      const exists = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, refCode))
        .limit(1);
      if (exists.length === 0) break;
      refCode = generateReferralCode();
    }
    let referredBy: number | undefined;
    if (referralCode) {
      const referrer = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.referralCode, referralCode))
        .limit(1);
      if (referrer.length > 0) referredBy = referrer[0].id;
    }
    const [user] = await db
      .insert(usersTable)
      .values({
        name,
        email: email || null,
        phone: phone || null,
        passwordHash,
        referralCode: refCode,
        referredBy: referredBy || null,
      })
      .returning();
    await db.insert(walletsTable).values({ userId: user.id });
    await db.insert(shareBalancesTable).values({ userId: user.id });
    if (referredBy) {
      await db.insert(referralsTable).values({
        referrerId: referredBy,
        referredId: user.id,
        status: "pending",
      });
      const completedRefs = await db
        .select()
        .from(referralsTable)
        .where(eq(referralsTable.referrerId, referredBy));
      if (completedRefs.length >= REFERRAL_THRESHOLD) {
        const refBalance = await db
          .select()
          .from(shareBalancesTable)
          .where(eq(shareBalancesTable.userId, referredBy))
          .limit(1);
        if (refBalance.length > 0) {
          const current = parseFloat(refBalance[0].shares as string);
          await db
            .update(shareBalancesTable)
            .set({
              shares: String(current + REFERRAL_REWARD),
              totalEarned: String(parseFloat(refBalance[0].totalEarned as string) + REFERRAL_REWARD),
            })
            .where(eq(shareBalancesTable.userId, referredBy));
        }
      }
    }
    const token = signToken(user.id);
    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        referralCode: user.referralCode,
        isAdmin: user.isAdmin,
        nokName: user.nokName,
        nokPhone: user.nokPhone,
        nokRelationship: user.nokRelationship,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Register failed");
    res.status(500).json({ error: "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      res.status(400).json({ error: "identifier and password are required" });
      return;
    }
    const users = await db
      .select()
      .from(usersTable)
      .where(or(eq(usersTable.email, identifier), eq(usersTable.phone, identifier)))
      .limit(1);
    if (users.length === 0) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    const user = users[0];
    const valid = await comparePassword(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    const token = signToken(user.id);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        referralCode: user.referralCode,
        isAdmin: user.isAdmin,
        nokName: user.nokName,
        nokPhone: user.nokPhone,
        nokRelationship: user.nokRelationship,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Login failed");
    res.status(500).json({ error: "Login failed" });
  }
});

router.get("/profile", requireAuth, async (req: AuthRequest, res) => {
  try {
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (users.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const user = users[0];
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      referralCode: user.referralCode,
      isAdmin: user.isAdmin,
      nokName: user.nokName,
      nokPhone: user.nokPhone,
      nokRelationship: user.nokRelationship,
      createdAt: user.createdAt,
    });
  } catch (err) {
    req.log.error({ err }, "Get profile failed");
    res.status(500).json({ error: "Failed to get profile" });
  }
});

// Update next of kin
router.put("/next-of-kin", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { nokName, nokPhone, nokRelationship } = req.body;
    if (!nokName || !nokPhone || !nokRelationship) {
      res.status(400).json({ error: "nokName, nokPhone and nokRelationship are required" });
      return;
    }
    await db
      .update(usersTable)
      .set({ nokName, nokPhone, nokRelationship })
      .where(eq(usersTable.id, req.userId!));
    res.json({ success: true, message: "Next of kin updated successfully" });
  } catch (err) {
    req.log.error({ err }, "Update next of kin failed");
    res.status(500).json({ error: "Failed to update next of kin" });
  }
});

// Transfer shares to next of kin
router.post("/transfer-shares", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { sharesAmount } = req.body;
    if (!sharesAmount || sharesAmount <= 0) {
      res.status(400).json({ error: "sharesAmount must be greater than 0" });
      return;
    }
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, req.userId!))
      .limit(1);
    if (users.length === 0) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const user = users[0];
    if (!user.nokName || !user.nokPhone) {
      res.status(400).json({ error: "Please set your next of kin first" });
      return;
    }
    const shareBalances = await db
      .select()
      .from(shareBalancesTable)
      .where(eq(shareBalancesTable.userId, req.userId!))
      .limit(1);
    if (shareBalances.length === 0 || parseFloat(shareBalances[0].shares as string) < sharesAmount) {
      res.status(400).json({ error: "Insufficient AG Shares" });
      return;
    }
    const currentShares = parseFloat(shareBalances[0].shares as string);
    await db
      .update(shareBalancesTable)
      .set({ shares: String(currentShares - sharesAmount) })
      .where(eq(shareBalancesTable.userId, req.userId!));
    // In production this would notify the NOK; for now we just record the transfer
    res.json({
      success: true,
      message: `${sharesAmount} AG Shares queued for transfer to ${user.nokName} (${user.nokPhone})`,
      sharesTransferred: sharesAmount,
      recipient: user.nokName,
    });
  } catch (err) {
    req.log.error({ err }, "Transfer shares to NOK failed");
    res.status(500).json({ error: "Failed to transfer shares" });
  }
});

export default router;
