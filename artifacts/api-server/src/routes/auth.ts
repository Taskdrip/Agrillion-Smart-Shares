import { Router } from "express";
import { db } from "@workspace/db";
import {
  usersTable,
  walletsTable,
  shareBalancesTable,
  referralsTable,
  nextOfKinTable,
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
        agId: `AG-${String(user.id).padStart(6, '0')}`,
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
        agId: `AG-${String(user.id).padStart(6, '0')}`,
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
      agId: `AG-${String(user.id).padStart(6, '0')}`,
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

// ── Multi-NOK endpoints ────────────────────────────────────────────────────

// List all next-of-kin
router.get("/next-of-kin", requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select()
      .from(nextOfKinTable)
      .where(eq(nextOfKinTable.userId, req.userId!));
    res.json({ success: true, nextOfKin: list });
  } catch (err) {
    req.log.error({ err }, "List next of kin failed");
    res.status(500).json({ error: "Failed to fetch next of kin" });
  }
});

// Add a new next-of-kin
router.post("/next-of-kin", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { name, phone, email, relationship, sharePercentage } = req.body;
    if (!name || !phone || !relationship) {
      res.status(400).json({ error: "name, phone, and relationship are required" });
      return;
    }
    // Validate total percentage stays ≤ 100
    const existing = await db
      .select()
      .from(nextOfKinTable)
      .where(eq(nextOfKinTable.userId, req.userId!));
    const totalPct = existing.reduce((s, n) => s + n.sharePercentage, 0);
    const newPct = Number(sharePercentage) || 0;
    if (totalPct + newPct > 100) {
      res.status(400).json({ error: `Total share percentage cannot exceed 100%. Current: ${totalPct}%` });
      return;
    }
    const [inserted] = await db
      .insert(nextOfKinTable)
      .values({
        userId: req.userId!,
        name,
        phone,
        email: email || null,
        relationship,
        sharePercentage: newPct,
      })
      .returning();
    res.json({ success: true, nextOfKin: inserted });
  } catch (err) {
    req.log.error({ err }, "Add next of kin failed");
    res.status(500).json({ error: "Failed to add next of kin" });
  }
});

// Update a next-of-kin entry
router.put("/next-of-kin/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, phone, email, relationship, sharePercentage } = req.body;
    if (!name || !phone || !relationship) {
      res.status(400).json({ error: "name, phone, and relationship are required" });
      return;
    }
    // Ensure this NOK belongs to the user
    const existing = await db
      .select()
      .from(nextOfKinTable)
      .where(eq(nextOfKinTable.userId, req.userId!));
    const target = existing.find(n => n.id === id);
    if (!target) {
      res.status(404).json({ error: "Next of kin not found" });
      return;
    }
    // Validate total percentage
    const totalPct = existing.filter(n => n.id !== id).reduce((s, n) => s + n.sharePercentage, 0);
    const newPct = Number(sharePercentage) || 0;
    if (totalPct + newPct > 100) {
      res.status(400).json({ error: `Total share percentage cannot exceed 100%. Remaining: ${100 - totalPct}%` });
      return;
    }
    const [updated] = await db
      .update(nextOfKinTable)
      .set({ name, phone, email: email || null, relationship, sharePercentage: newPct })
      .where(eq(nextOfKinTable.id, id))
      .returning();
    res.json({ success: true, nextOfKin: updated });
  } catch (err) {
    req.log.error({ err }, "Update next of kin failed");
    res.status(500).json({ error: "Failed to update next of kin" });
  }
});

// Delete a next-of-kin entry
router.delete("/next-of-kin/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    const existing = await db
      .select()
      .from(nextOfKinTable)
      .where(eq(nextOfKinTable.userId, req.userId!));
    const target = existing.find(n => n.id === id);
    if (!target) {
      res.status(404).json({ error: "Next of kin not found" });
      return;
    }
    await db.delete(nextOfKinTable).where(eq(nextOfKinTable.id, id));
    res.json({ success: true, message: "Next of kin removed" });
  } catch (err) {
    req.log.error({ err }, "Delete next of kin failed");
    res.status(500).json({ error: "Failed to delete next of kin" });
  }
});

// Transfer shares to a specific next-of-kin
router.post("/transfer-shares", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { sharesAmount, nokId } = req.body;
    if (!sharesAmount || sharesAmount <= 0) {
      res.status(400).json({ error: "sharesAmount must be greater than 0" });
      return;
    }
    // Fetch NOK list for the user
    const nokList = await db
      .select()
      .from(nextOfKinTable)
      .where(eq(nextOfKinTable.userId, req.userId!));
    if (nokList.length === 0) {
      res.status(400).json({ error: "Please add at least one next of kin first" });
      return;
    }
    let recipient = nokId ? nokList.find(n => n.id === Number(nokId)) : nokList[0];
    if (!recipient) {
      res.status(404).json({ error: "Next of kin not found" });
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
    res.json({
      success: true,
      message: `${sharesAmount} AG Shares queued for transfer to ${recipient.name} (${recipient.phone})`,
      sharesTransferred: sharesAmount,
      recipient: recipient.name,
    });
  } catch (err) {
    req.log.error({ err }, "Transfer shares to NOK failed");
    res.status(500).json({ error: "Failed to transfer shares" });
  }
});

export default router;
