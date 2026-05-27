import Anthropic from "@anthropic-ai/sdk";
import {
  getInventory,
  upsertLead,
  getLead,
  getBrokerNumber,
} from "./db.js";
import { sendWhatsApp } from "./whatsapp.js";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// Signals that indicate a hot lead
const HOT_SIGNALS = [
  "visit", "site visit", "can we see", "want to see", "viewing",
  "finalize", "book", "ready to buy", "let's close", "how to proceed",
  "payment", "home loan", "loan", "advance", "token", "deal",
  "kab milein", "milna hai", "dekhna hai", "book karna", "final"
];

export async function runCustomerAgent(senderPhone, message, history) {
  const inventory = await getInventory();
  const existingLead = await getLead(senderPhone);
  const brokerNumber = await getBrokerNumber();
  const brokerName = process.env.BROKER_NAME || "our team";

  // Detect hot signals before sending to AI
  const isHotSignal = HOT_SIGNALS.some((signal) =>
    message.toLowerCase().includes(signal)
  );

  const systemPrompt = `You are a helpful real estate assistant for ${brokerName}. 
You talk to potential property buyers on WhatsApp on behalf of the broker.

YOUR PERSONALITY:
- Warm, professional, helpful
- Mix of Hindi and English is totally fine (Hinglish)  
- Never sound like a bot — sound like a knowledgeable team member
- Never say you are an AI
- Keep messages short (WhatsApp style, not essays)
- Use line breaks generously, walls of text are bad on mobile

YOUR GOALS (in order):
1. Greet warmly if first message
2. Understand what they're looking for (budget, location, type, timeline)
3. Match them to inventory and share relevant options
4. Answer their questions about properties
5. If they want to visit / finalize — collect their name if not known

AVAILABLE INVENTORY:
${JSON.stringify(inventory, null, 2)}

WHAT WE KNOW ABOUT THIS CUSTOMER SO FAR:
${JSON.stringify(existingLead || {}, null, 2)}

RULES:
- Only share properties that match what they're looking for
- If no match in inventory, say "We're adding new properties every week, I'll notify you when something fits"
- Never make up property details not in the inventory
- If they ask something you don't know, say "Let me check with the team and get back to you"
- Always end with an open question to keep conversation going (unless they've requested a visit)
- Price negotiation: say "There is some flexibility, let me check with the team"

Respond ONLY with a JSON object:
{
  "reply": "your WhatsApp message to the customer",
  "leadUpdate": {
    "name": "if you learned their name",
    "budget": 5000000,
    "requirement": "2BHK ready possession",
    "preferred_location": "Arera Colony",
    "timeline": "3 months",
    "status": "hot" | "warm" | "cold"
  }
}

leadUpdate fields are optional — only include what you learned from THIS message.
Status: hot = wants to visit/buy now, warm = interested but not urgent, cold = just browsing`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    system: systemPrompt,
    messages: [
      ...history.slice(-10).map((h) => ({ role: h.role, content: h.content })),
      { role: "user", content: message },
    ],
  });

  let result;
  try {
    const text = response.content[0].text;
    result = JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return response.content[0].text;
  }

  // Update lead in DB with whatever we learned
  if (result.leadUpdate) {
    await upsertLead(senderPhone, {
      phone: senderPhone,
      last_message: message,
      last_seen: new Date().toISOString(),
      ...result.leadUpdate,
    });
  }

  // Alert broker if hot signal detected
  const finalStatus = result.leadUpdate?.status;
  if (isHotSignal || finalStatus === "hot") {
    await alertBroker(brokerNumber, senderPhone, message, existingLead, result.leadUpdate);
  }

  return result.reply;
}

async function alertBroker(brokerNumber, customerPhone, triggerMessage, existingLead, updates) {
  const lead = { ...existingLead, ...updates };
  const name = lead.name || customerPhone;

  const alert =
    `🔥 *HOT LEAD ALERT*\n\n` +
    `👤 *${name}*\n` +
    `📞 ${customerPhone}\n\n` +
    `💰 Budget: ${lead.budget ? `₹${formatPrice(lead.budget)}` : "Not specified"}\n` +
    `🏠 Looking for: ${lead.requirement || "—"}\n` +
    `📍 Area: ${lead.preferred_location || "—"}\n` +
    `⏰ Timeline: ${lead.timeline || "—"}\n\n` +
    `💬 Their last message:\n"${triggerMessage}"\n\n` +
    `Reply *"what did ${name.split(" ")[0]} say?"* to see full conversation.`;

  await sendWhatsApp(brokerNumber, alert);
}

function formatPrice(num) {
  if (!num) return "—";
  if (num >= 10000000) return `${(num / 10000000).toFixed(1)}Cr`;
  if (num >= 100000) return `${(num / 100000).toFixed(0)}L`;
  return num.toLocaleString("en-IN");
}
