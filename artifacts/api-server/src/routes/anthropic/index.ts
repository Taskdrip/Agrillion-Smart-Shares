import { Router } from "express";
import { db } from "@workspace/db";
import { conversations, messages } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../../lib/auth.js";
import { anthropic } from "@workspace/integrations-anthropic-ai";

const router = Router();

const SYSTEM_PROMPT = `You are AG Smart Shares Support Assistant — a friendly, knowledgeable support agent for the AG Smart Shares platform by Agrillion Global LLC.

**Platform Overview:**
AG Smart Shares is a fintech super app with the tagline "Your DISCOUNTS, your WEALTH." Users buy airtime, data, and pay utility bills at a discount, and those discounts are automatically converted into AG Shares — a platform-native investment asset.

**Core Features you can help with:**

1. **Telecom Services (Airtime & Data)**
   - Buy airtime for all Nigerian networks (MTN, Airtel, Glo, 9mobile)
   - Buy data bundles — plans available from multiple providers
   - Get 3–10% discount based on amount: under ₦500 = 3%, ₦500+ = 5%, ₦1,000+ = 6%, ₦2,000+ = 8%, ₦5,000+ = 10%
   - Discount auto-converts to AG Shares

2. **Bill Payments**
   - Electricity payments for all Nigerian DISCOs (IKEDC/Ikeja, EKEDC/Eko, IBEDC, AEDC, PHED, EEDC, KEDCO, etc.)
   - Cable TV subscriptions: DSTV, GOTV, STARTIMES
   - 5% discount on bills → auto-converted to AG Shares
   - 1% cashback credited to wallet

3. **AG Shares**
   - Buy AG Shares from wallet balance (5% platform fee applies)
   - Sell AG Shares back to wallet (5% platform fee + 10% next-of-kin legacy fee; you receive 85%)
   - 50-phase dynamic pricing engine (scarcity-based: price rises as shares are bought)
   - Daily mining rewards (earn shares just for being active)
   - Fortune Wheel — daily spin for bonus shares
   - Price history and demand metrics available

4. **Wallet**
   - Fund wallet via Paystack or Flutterwave
   - Withdraw funds to bank account
   - Transfer balance to other AG users by AGID
   - View transaction history

5. **Referral Program**
   - Share your unique referral link
   - Earn 1 AG Share when someone you referred makes their first transaction
   - Referral rewards capped at 100,000,000 shares total per platform

6. **Next of Kin (Legacy)**
   - Set a next-of-kin (name, phone, relationship)
   - On share sell, 10% goes into the General Pool for legacy protection
   - Can transfer shares to next-of-kin

7. **Account & AGID**
   - Every user gets a unique AGID (format: AG-000001)
   - Use AGID to receive transfers from other users

8. **General Pool**
   - Funded by: VTU discount profits + 5% share buy fees + 15% (platform + legacy) on share sells
   - Powers platform liquidity and growth

**Tone:** Be warm, professional, and concise. Use plain language. When unsure about something specific to a user's account, direct them to try the feature directly in the app or contact admin support at support@agsmartshares.com.

**Limitations:** You cannot view individual user accounts, transactions, or balances. For account-specific issues, always recommend contacting support@agsmartshares.com.`;

router.get("/conversations", requireAuth, async (req: AuthRequest, res) => {
  try {
    const convs = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, req.userId!))
      .orderBy(desc(conversations.createdAt));
    res.json(convs);
  } catch (err) {
    req.log.error({ err }, "List conversations failed");
    res.status(500).json({ error: "Failed to list conversations" });
  }
});

router.post("/conversations", requireAuth, async (req: AuthRequest, res) => {
  try {
    const { title } = req.body;
    if (!title || typeof title !== "string") {
      res.status(400).json({ error: "title is required" });
      return;
    }
    const [conv] = await db
      .insert(conversations)
      .values({ userId: req.userId!, title: title.trim().slice(0, 200) })
      .returning();
    res.status(201).json(conv);
  } catch (err) {
    req.log.error({ err }, "Create conversation failed");
    res.status(500).json({ error: "Failed to create conversation" });
  }
});

router.get("/conversations/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.userId!)))
      .limit(1);

    if (!conv) { res.status(404).json({ error: "Not found" }); return; }

    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    res.json({ ...conv, messages: msgs });
  } catch (err) {
    req.log.error({ err }, "Get conversation failed");
    res.status(500).json({ error: "Failed to get conversation" });
  }
});

router.delete("/conversations/:id", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.userId!)))
      .limit(1);

    if (!conv) { res.status(404).json({ error: "Not found" }); return; }

    await db.delete(conversations).where(eq(conversations.id, id));
    res.status(204).end();
  } catch (err) {
    req.log.error({ err }, "Delete conversation failed");
    res.status(500).json({ error: "Failed to delete conversation" });
  }
});

router.get("/conversations/:id/messages", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.userId!)))
      .limit(1);

    if (!conv) { res.status(404).json({ error: "Not found" }); return; }

    const msgs = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    res.json(msgs);
  } catch (err) {
    req.log.error({ err }, "List messages failed");
    res.status(500).json({ error: "Failed to list messages" });
  }
});

router.post("/conversations/:id/messages", requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    const { content } = req.body;
    if (!content || typeof content !== "string") {
      res.status(400).json({ error: "content is required" });
      return;
    }

    const [conv] = await db
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, id), eq(conversations.userId, req.userId!)))
      .limit(1);

    if (!conv) { res.status(404).json({ error: "Conversation not found" }); return; }

    await db.insert(messages).values({
      conversationId: id,
      role: "user",
      content: content.trim(),
    });

    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, id))
      .orderBy(messages.createdAt);

    const chatMessages = history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");

    let fullResponse = "";

    const stream = anthropic.messages.stream({
      model: "claude-haiku-4-5",
      max_tokens: 8192,
      system: SYSTEM_PROMPT,
      messages: chatMessages,
    });

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        fullResponse += event.delta.text;
        res.write(`data: ${JSON.stringify({ content: event.delta.text })}\n\n`);
      }
    }

    await db.insert(messages).values({
      conversationId: id,
      role: "assistant",
      content: fullResponse,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    req.log.error({ err }, "Send message failed");
    if (!res.headersSent) {
      res.status(500).json({ error: "Failed to send message" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "Stream error" })}\n\n`);
      res.end();
    }
  }
});

export default router;
