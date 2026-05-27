import Anthropic from "@anthropic-ai/sdk";
import { getInventory, getLeads, addInventory, updateLead } from "./db.js";
import { sendWhatsApp } from "./whatsapp.js";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function runBrokerAgent(message, history) {
  const inventory = await getInventory();
  const leads = await getLeads();

  // Detect special commands first (faster than AI for simple ops)
  const lower = message.toLowerCase();

  if (lower.includes("hot leads") || lower.includes("hot lead")) {
    return formatHotLeads(leads);
  }

  if (lower.includes("all leads") || lower.includes("show leads")) {
    return formatAllLeads(leads);
  }

  if (lower.includes("inventory") && lower.includes("show")) {
    return formatInventory(inventory);
  }

  // Use Claude for everything else (adding inventory, complex queries, summaries)
  const systemPrompt = `You are an AI assistant helping a real estate broker manage their business via WhatsApp.

The broker talks to you in natural language. You have two jobs:
1. Parse their messages and return structured JSON actions
2. Answer questions about leads and inventory

CURRENT INVENTORY:
${JSON.stringify(inventory, null, 2)}

CURRENT LEADS (last 20):
${JSON.stringify(leads.slice(0, 20), null, 2)}

Respond ONLY with a JSON object in this format:
{
  "action": "add_inventory" | "update_lead" | "answer" | "summary" | "broadcast_draft",
  "reply": "The message to send back to the broker (friendly, concise)",
  "data": { ... } // only if action is add_inventory or update_lead
}

For add_inventory, data should be:
{
  "title": "3BHK Arera Colony",
  "price": 8500000,
  "location": "Arera Colony, Bhopal",
  "type": "3BHK",
  "status": "ready" | "under_construction",
  "floor": "9th",
  "parking": true,
  "notes": "any extra details"
}

For update_lead, data should be:
{
  "phone": "91XXXXXXXXXX",
  "status": "hot" | "warm" | "cold" | "closed" | "lost"
}

Examples:
- "3BHK Arera Colony 85L ready possession 9th floor" → add_inventory
- "mark Rahul as closed" → update_lead  
- "what did Priya say?" → answer (summarize from leads data)
- "show me hot leads" → answer (filter and format hot leads)
- "pause the agent" → answer (tell broker to text PAUSE to stop agent - not implemented yet)

Always be concise. Broker is busy. Use emojis sparingly.`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    system: systemPrompt,
    messages: [
      ...history.slice(-6).map((h) => ({ role: h.role, content: h.content })),
      { role: "user", content: message },
    ],
  });

  let result;
  try {
    const text = response.content[0].text;
    result = JSON.parse(text.replace(/```json|```/g, "").trim());
  } catch {
    return response.content[0].text; // fallback to raw text
  }

  // Execute the action
  if (result.action === "add_inventory" && result.data) {
    await addInventory(result.data);
  }

  if (result.action === "update_lead" && result.data) {
    await updateLead(result.data.phone, { status: result.data.status });
  }

  return result.reply;
}

// ── Formatting helpers ──────────────────────────────────────────────

function formatHotLeads(leads) {
  const hot = leads.filter((l) => l.status === "hot");
  if (!hot.length) return "No hot leads right now. 🙁 Keep going!";

  return (
    `🔥 *${hot.length} Hot Lead${hot.length > 1 ? "s" : ""}*\n\n` +
    hot
      .map(
        (l, i) =>
          `${i + 1}. *${l.name || l.phone}*\n` +
          `   💰 Budget: ₹${formatPrice(l.budget)}\n` +
          `   🏠 Looking for: ${l.requirement || "—"}\n` +
          `   📍 Area: ${l.preferred_location || "—"}\n` +
          `   💬 "${l.last_message?.slice(0, 60)}..."\n` +
          `   📞 ${l.phone}`
      )
      .join("\n\n")
  );
}

function formatAllLeads(leads) {
  if (!leads.length) return "No leads yet. Share your number with clients!";

  const grouped = { hot: [], warm: [], cold: [] };
  leads.forEach((l) => {
    const bucket = grouped[l.status] || grouped.cold;
    bucket.push(l);
  });

  return (
    `📋 *All Leads (${leads.length})*\n\n` +
    `🔥 Hot: ${grouped.hot.length}\n` +
    `🌡️ Warm: ${grouped.warm.length}\n` +
    `❄️ Cold: ${grouped.cold.length}\n\n` +
    `Reply *"hot leads"* for details on hot leads.`
  );
}

function formatInventory(inventory) {
  if (!inventory.length)
    return 'No inventory yet. Add a property like:\n"3BHK Arera Colony 85L ready possession"';

  return (
    `🏘️ *Your Inventory (${inventory.length} properties)*\n\n` +
    inventory
      .map(
        (p, i) =>
          `${i + 1}. *${p.title}*\n` +
          `   ₹${formatPrice(p.price)} | ${p.status === "ready" ? "Ready ✅" : "Under Construction 🏗️"}\n` +
          `   📍 ${p.location}`
      )
      .join("\n\n")
  );
}

function formatPrice(num) {
  if (!num) return "—";
  if (num >= 10000000) return `${(num / 10000000).toFixed(1)}Cr`;
  if (num >= 100000) return `${(num / 100000).toFixed(0)}L`;
  return num.toLocaleString("en-IN");
}
