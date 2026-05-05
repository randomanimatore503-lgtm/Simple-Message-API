import { Router, type IRouter } from "express";
import axios from "axios";

const router: IRouter = Router();

const REPLY_TIMEOUT_MS = 10 * 60 * 1000;

const pendingConversations = new Map<string, NodeJS.Timeout>();

function lockNumber(to: string) {
  if (pendingConversations.has(to)) {
    clearTimeout(pendingConversations.get(to)!);
  }
  const timer = setTimeout(() => {
    pendingConversations.delete(to);
  }, REPLY_TIMEOUT_MS);
  pendingConversations.set(to, timer);
}

function unlockNumber(to: string) {
  if (pendingConversations.has(to)) {
    clearTimeout(pendingConversations.get(to)!);
    pendingConversations.delete(to);
  }
}

router.post("/send-message", async (req, res) => {
  try {
    const body = req.body ?? {};
    const client_id = body.client_id ?? req.headers["client_id"];
    const to = body.to ?? req.headers["to"];
    const message = body.message ?? req.headers["message"];

    if (!client_id || !to || !message) {
      return res.status(400).json({
        error: "Missing fields",
        received: { client_id, to, message },
      });
    }

    if (pendingConversations.has(String(to))) {
      return res.status(429).json({
        error: "Conversation in progress",
        details: `Already waiting for a reply from ${to}. Call /reply-received to unlock.`,
      });
    }

    const token = process.env[`TOKEN_${String(client_id).toUpperCase()}`];
    const phoneId = process.env.PHONE_NUMBER_ID;

    if (!token) {
      return res.status(400).json({ error: "Invalid client_id" });
    }

    if (process.env.MODE === "mock") {
      lockNumber(String(to));
      return res.json({
        success: true,
        mock: true,
        client_id,
        to,
        message,
        token_found: true,
        waiting_for_reply: true,
      });
    }

    const response = await axios.post(
      `https://graph.facebook.com/v19.0/${phoneId}/messages`,
      {
        messaging_product: "whatsapp",
        to,
        type: "text",
        text: { body: message },
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    );

    lockNumber(String(to));

    return res.json({ ...response.data, waiting_for_reply: true });
  } catch (err: any) {
    return res.status(500).json({
      error: "Failed to send message",
      details: err?.response?.data || err.message,
    });
  }
});

router.post("/reply-received", (req, res) => {
  const body = req.body ?? {};
  const to = body.to ?? req.headers["to"];

  if (!to) {
    return res.status(400).json({ error: "Missing 'to' field" });
  }

  unlockNumber(String(to));
  return res.json({ success: true, unlocked: to });
});

router.get("/conversation-status", (req, res) => {
  const to = req.query["to"] as string;
  if (!to) {
    return res.status(400).json({ error: "Missing 'to' query param" });
  }
  return res.json({
    to,
    waiting_for_reply: pendingConversations.has(to),
  });
});

export default router;
