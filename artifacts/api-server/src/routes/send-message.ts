import { Router, type IRouter } from "express";
import axios from "axios";

const router: IRouter = Router();

router.post("/send-message", async (req, res) => {
  try {
    let body = req.body;
    if (typeof body === "string") {
      try { body = JSON.parse(body); } catch { body = {}; }
    }
    if (!body || typeof body !== "object") {
      return res.status(400).json({ error: "Invalid or missing JSON body" });
    }
    const { client_id, to, message } = body;

    if (!client_id || !to || !message) {
      return res.status(400).json({ error: "Missing fields" });
    }

    const token = process.env[`TOKEN_${String(client_id).toUpperCase()}`];
    const phoneId = process.env.PHONE_NUMBER_ID;

    if (!token) {
      return res.status(400).json({ error: "Invalid client_id" });
    }

    if (process.env.MODE === "mock") {
      return res.json({
        success: true,
        mock: true,
        client_id,
        to,
        message,
        token_found: true,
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

    return res.json(response.data);
  } catch (err: any) {
    return res.status(500).json({
      error: "Failed to send message",
      details: err?.response?.data || err.message,
    });
  }
});

export default router;
