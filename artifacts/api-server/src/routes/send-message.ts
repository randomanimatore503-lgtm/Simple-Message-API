import { Router, type IRouter } from "express";

const router: IRouter = Router();

router.post("/send-message", (req, res) => {
  const body = req.body;
  res.json({ received: true, data: body });
});

export default router;
