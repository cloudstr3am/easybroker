import express from "express";
import { handleIncoming } from "./handler.js";

const app = express();
app.use(express.json());

// 360dialog sends all messages here
app.post("/webhook", async (req, res) => {
  res.sendStatus(200); // acknowledge immediately (WhatsApp requirement)

  const messages = req.body?.messages;
  if (!messages?.length) return;

  for (const msg of messages) {
    await handleIncoming(msg).catch(console.error);
  }
});

// 360dialog webhook verification
app.get("/webhook", (req, res) => {
  res.send(req.query["hub.challenge"] || "ok");
});

app.listen(3000, () => console.log("🚀 Webhook live on port 3000"));
