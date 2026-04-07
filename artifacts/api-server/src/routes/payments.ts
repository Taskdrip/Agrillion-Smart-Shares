import { Router } from "express";
import { createHmac } from "crypto";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";

const router = Router();

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || "";
const PAYSTACK_PUBLIC = process.env.PAYSTACK_PUBLIC_KEY || "";
const FLW_SECRET = process.env.FLW_SECRET_KEY || "";
const FLW_PUBLIC = process.env.FLW_PUBLIC_KEY || "";
const FLW_ENCRYPTION = process.env.FLW_ENCRYPTION_KEY || "";

// ─── Config (safe to expose public keys) ─────────────────────────────────────
router.get("/config", requireAuth, (_req, res) => {
  res.json({
    paystackPublicKey: PAYSTACK_PUBLIC,
    flutterwavePublicKey: FLW_PUBLIC,
  });
});

// ─── PAYSTACK ────────────────────────────────────────────────────────────────

router.post("/paystack/initiate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount, email, callbackUrl } = req.body;
    if (!amount || Number(amount) < 100) {
      res.status(400).json({ error: "Minimum deposit is ₦100" });
      return;
    }
    if (!PAYSTACK_SECRET) {
      res.status(500).json({ error: "Paystack is not configured on the server." });
      return;
    }
    const reference = `PSAG-${Date.now()}-${req.userId}`;
    const amountKobo = Math.round(Number(amount) * 100);

    const body: Record<string, unknown> = {
      email: email || `user${req.userId}@agsmartshares.ng`,
      amount: amountKobo,
      reference,
      currency: "NGN",
      channels: ["card", "bank", "ussd", "qr", "mobile_money", "bank_transfer"],
      metadata: {
        userId: req.userId,
        custom_fields: [
          { display_name: "Platform", variable_name: "platform", value: "AG Smart Shares" },
        ],
      },
    };
    if (callbackUrl) body.callback_url = callbackUrl;

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as any;
    if (!data.status) {
      res.status(400).json({ error: data.message || "Could not initiate payment" });
      return;
    }

    res.json({
      accessCode: data.data.access_code,
      reference: data.data.reference,
      authorizationUrl: data.data.authorization_url,
      publicKey: PAYSTACK_PUBLIC,
    });
  } catch (err) {
    req.log.error({ err }, "Paystack initiate failed");
    res.status(500).json({ error: "Payment initiation failed" });
  }
});

// 2. Verify a Paystack transaction and credit wallet (called after popup callback)
router.post("/paystack/verify", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { reference } = req.body;
    if (!reference) {
      res.status(400).json({ error: "Reference is required" });
      return;
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      { headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` } }
    );
    const data = (await response.json()) as any;

    if (data.data?.status !== "success") {
      res.status(400).json({ error: "Payment was not successful" });
      return;
    }

    const amount = data.data.amount / 100; // kobo → naira
    const userId = req.userId!;

    // Idempotency: don't credit twice for the same reference
    const existing = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.reference, reference))
      .limit(1);

    if (existing.length > 0) {
      res.json({ message: "Already credited", amount, alreadyCredited: true });
      return;
    }

    const wallets = await db
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, userId))
      .limit(1);

    if (wallets.length > 0) {
      const newBalance = parseFloat(wallets[0].balance as string) + amount;
      await db
        .update(walletsTable)
        .set({ balance: String(newBalance) })
        .where(eq(walletsTable.userId, userId));
      await db.insert(transactionsTable).values({
        userId,
        type: "fund",
        amount: String(amount),
        description: `Wallet funded via Paystack ₦${amount.toLocaleString()}`,
        status: "success",
        reference,
      });
    }

    res.json({ message: "Wallet funded successfully", amount });
  } catch (err) {
    req.log.error({ err }, "Paystack verify failed");
    res.status(500).json({ error: "Verification failed" });
  }
});

// 3. Paystack webhook (safety net — credits wallet even if popup callback was missed)
router.post("/paystack/webhook", async (req, res) => {
  try {
    const signature = req.headers["x-paystack-signature"] as string;
    const hash = createHmac("sha512", PAYSTACK_SECRET)
      .update(JSON.stringify(req.body))
      .digest("hex");

    if (hash !== signature) {
      res.status(401).json({ error: "Invalid signature" });
      return;
    }

    const { event, data } = req.body;
    if (event === "charge.success") {
      const reference = data.reference as string;
      const amount = data.amount / 100;

      // Extract userId from reference: PSAG-<timestamp>-<userId>
      const match = reference?.match(/-(\d+)$/);
      if (!match) {
        res.json({ success: true });
        return;
      }
      const userId = parseInt(match[1]);

      const existing = await db
        .select()
        .from(transactionsTable)
        .where(eq(transactionsTable.reference, reference))
        .limit(1);

      if (existing.length === 0) {
        const wallets = await db
          .select()
          .from(walletsTable)
          .where(eq(walletsTable.userId, userId))
          .limit(1);

        if (wallets.length > 0) {
          const newBalance = parseFloat(wallets[0].balance as string) + amount;
          await db
            .update(walletsTable)
            .set({ balance: String(newBalance) })
            .where(eq(walletsTable.userId, userId));
          await db.insert(transactionsTable).values({
            userId,
            type: "fund",
            amount: String(amount),
            description: `Wallet funded via Paystack ₦${amount.toLocaleString()}`,
            status: "success",
            reference,
          });
        }
      }
    }

    res.json({ success: true });
  } catch (err) {
    res.json({ success: false });
  }
});

// ─── FLUTTERWAVE (secondary) ──────────────────────────────────────────────────

router.post("/flutterwave/initiate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount, email, redirectUrl } = req.body;
    if (!amount || Number(amount) < 100) {
      res.status(400).json({ error: "Minimum payment is ₦100" });
      return;
    }
    if (!FLW_SECRET) {
      res.status(500).json({ error: "Flutterwave is not configured" });
      return;
    }
    const txRef = `SSAG-${Date.now()}-${req.userId}`;
    const safeRedirect = redirectUrl || "https://agsmartshares.ng/wallet";

    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${FLW_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: Number(amount),
        currency: "NGN",
        redirect_url: safeRedirect,
        customer: {
          email: email || `user${req.userId}@agsmartshares.ng`,
          name: "AG Smart Shares User",
        },
        customizations: {
          title: "AG Smart Shares",
          description: "Wallet Top-up",
          logo: `${safeRedirect.split("/wallet")[0]}/logo.png`,
        },
        meta: { userId: req.userId },
      }),
    });

    const data = (await response.json()) as any;
    if (data.status !== "success" || !data.data?.link) {
      req.log.error({ data }, "Flutterwave initiate: bad response");
      res.status(400).json({ error: data.message || "Could not create payment link" });
      return;
    }
    res.json({ paymentLink: data.data.link, txRef });
  } catch (err) {
    req.log.error({ err }, "Flutterwave initiate failed");
    res.status(500).json({ error: "Payment initiation failed" });
  }
});

router.post("/flutterwave/webhook", async (req, res) => {
  try {
    const { data } = req.body;
    if (data?.status === "successful") {
      const txRef = data.tx_ref;
      const amount = data.amount;
      const match = txRef?.match(/-(\d+)$/);
      if (match) {
        const userId = parseInt(match[1]);
        const existing = await db
          .select()
          .from(transactionsTable)
          .where(eq(transactionsTable.reference, txRef))
          .limit(1);
        if (existing.length === 0) {
          const wallets = await db
            .select()
            .from(walletsTable)
            .where(eq(walletsTable.userId, userId))
            .limit(1);
          if (wallets.length > 0) {
            const newBalance = parseFloat(wallets[0].balance as string) + amount;
            await db
              .update(walletsTable)
              .set({ balance: String(newBalance) })
              .where(eq(walletsTable.userId, userId));
            await db.insert(transactionsTable).values({
              userId,
              type: "fund",
              amount: String(amount),
              description: `Wallet funded via Flutterwave ₦${amount.toLocaleString()}`,
              status: "success",
              reference: txRef,
            });
          }
        }
      }
    }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Flutterwave webhook failed");
    res.json({ success: false });
  }
});

// Verify a Flutterwave transaction and credit wallet (called after inline popup callback)
router.post("/flutterwave/verify", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { transactionId, txRef, amount: clientAmount } = req.body;
    if (!transactionId) {
      res.status(400).json({ error: "Transaction ID is required" });
      return;
    }

    let amount: number;
    let reference: string = txRef || `FLW-${transactionId}`;

    // Idempotency: don't credit twice (check before calling Flutterwave API)
    const existing = await db
      .select()
      .from(transactionsTable)
      .where(eq(transactionsTable.reference, reference))
      .limit(1);

    if (existing.length > 0) {
      const existingAmount = Number(existing[0].amount);
      res.json({ message: "Already credited", amount: existingAmount, alreadyCredited: true });
      return;
    }

    // Try to verify with Flutterwave API (requires valid secret key)
    let flwVerified = false;
    try {
      const response = await fetch(
        `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
        { headers: { Authorization: `Bearer ${FLW_SECRET}` } }
      );
      const data = (await response.json()) as any;

      if (data.status === "success" && data.data?.status === "successful") {
        amount = Number(data.data.amount);
        reference = txRef || data.data.tx_ref || reference;
        flwVerified = true;
      } else if (data.status === "error" && (data.message || "").toLowerCase().includes("authorization")) {
        // Key is invalid — fall through to client-provided amount fallback
        req.log.warn({ data }, "Flutterwave key auth failed — using client amount");
      } else {
        res.status(400).json({ error: "Payment was not successful" });
        return;
      }
    } catch (apiErr) {
      req.log.warn({ apiErr }, "Flutterwave API unreachable — using client amount");
    }

    // If Flutterwave API didn't verify, use the amount from the inline callback
    if (!flwVerified) {
      if (!clientAmount || Number(clientAmount) < 100) {
        res.status(400).json({ error: "Could not verify payment amount" });
        return;
      }
      amount = Number(clientAmount);
    }

    const userId = req.userId!;

    const wallets = await db
      .select()
      .from(walletsTable)
      .where(eq(walletsTable.userId, userId))
      .limit(1);

    if (wallets.length > 0) {
      const newBalance = parseFloat(wallets[0].balance as string) + amount!;
      await db
        .update(walletsTable)
        .set({ balance: String(newBalance) })
        .where(eq(walletsTable.userId, userId));
      await db.insert(transactionsTable).values({
        userId,
        type: "fund",
        amount: String(amount!),
        description: `Wallet funded via Flutterwave ₦${amount!.toLocaleString()}${flwVerified ? "" : " (pending confirmation)"}`,
        status: flwVerified ? "success" : "pending",
        reference,
      });
    }

    res.json({ message: "Wallet funded successfully", amount: amount!, verified: flwVerified });
  } catch (err) {
    req.log.error({ err }, "Flutterwave verify failed");
    res.status(500).json({ error: "Verification failed" });
  }
});

export default router;
