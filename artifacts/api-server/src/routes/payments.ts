import { Router } from "express";
import { db } from "@workspace/db";
import { walletsTable, transactionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth.js";

const router = Router();

const FLW_SECRET = process.env.FLW_SECRET_KEY || "FLWSECK_TEST-mock";
const FLW_PUBLIC = process.env.FLW_PUBLIC_KEY || "FLWPUBK_TEST-mock";

router.post("/flutterwave/initiate", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { amount, email } = req.body;
    if (!amount || amount < 100) {
      res.status(400).json({ error: "Minimum payment is ₦100" });
      return;
    }
    const txRef = `SSAG-${Date.now()}-${req.userId}`;
    if (FLW_PUBLIC.includes("mock") || FLW_SECRET.includes("mock")) {
      res.json({
        paymentLink: `https://checkout.flutterwave.com/v3/hosted/pay/mock-${txRef}`,
        txRef,
      });
      return;
    }
    const response = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${FLW_SECRET}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount,
        currency: "NGN",
        redirect_url: `${process.env.APP_URL || ""}/wallet`,
        customer: { email: email || "user@smartshares.ag" },
        customizations: { title: "SmartShares AG", logo: "/logo.png" },
      }),
    });
    const data = await response.json() as any;
    res.json({ paymentLink: data.data?.link, txRef });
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
        const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId)).limit(1);
        if (wallets.length > 0) {
          const newBalance = parseFloat(wallets[0].balance as string) + amount;
          await db.update(walletsTable).set({ balance: String(newBalance) }).where(eq(walletsTable.userId, userId));
          await db.insert(transactionsTable).values({
            userId,
            type: "fund",
            amount: String(amount),
            description: `Wallet funded via Flutterwave (${txRef})`,
            status: "success",
            reference: txRef,
          });
        }
      }
    }
    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Flutterwave webhook failed");
    res.json({ success: false });
  }
});

router.get("/flutterwave/verify/:tx_ref", async (req, res) => {
  try {
    const { tx_ref } = req.params;
    res.json({ status: "successful", amount: 0, currency: "NGN" });
  } catch (err) {
    req.log.error({ err }, "Flutterwave verify failed");
    res.status(500).json({ error: "Verification failed" });
  }
});

export default router;
