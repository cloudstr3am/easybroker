# WhatsApp AI CRM for Real Estate Brokers

One WhatsApp number. AI talks to customers 24/7. Broker only gets hot leads.

---

## How It Works

```
Customer texts the number  →  AI qualifies them, answers queries
Broker texts the number    →  AI accepts commands, shows summaries
Hot lead detected          →  Broker gets instant alert on their phone
```

---

## Setup (30 minutes)

### Step 1 — Get a WhatsApp Number via 360dialog

1. Go to [360dialog.com](https://360dialog.com) and sign up
2. Create a new WhatsApp Business Account
3. Get a fresh number (costs ~$5/month)
4. Copy your **API Key** from the dashboard
5. Set your webhook URL to: `https://your-domain.com/webhook`

### Step 2 — Set Up Supabase

1. Go to [supabase.com](https://supabase.com) and create a free project
2. Go to **SQL Editor** and paste the contents of `supabase/schema.sql`
3. Run it — this creates all tables
4. **Update the broker phone number** in the config table:
   ```sql
   update config set value = '919XXXXXXXXX' where key = 'broker_phone';
   ```
5. Copy your **Project URL** and **Service Key** from Settings → API

### Step 3 — Deploy to Railway

1. Go to [railway.app](https://railway.app) and create a new project
2. Connect your GitHub repo (push this code first)
3. Add environment variables from `.env.example`
4. Deploy — Railway gives you a public URL automatically

### Step 4 — Set Webhook in 360dialog

In your 360dialog dashboard, set the webhook URL to:
```
https://your-railway-url.up.railway.app/webhook
```

### Step 5 — Test It

**As a customer** — Text the WhatsApp number:
```
"Hi, looking for 2BHK in Bhopal under 60L"
```

**As the broker** (from your personal number) — Text the same number:
```
"3BHK Arera Colony 85L ready possession 9th floor"
"show hot leads"
"what did Priya say?"
```

---

## Broker Commands (Natural Language)

| Say this | What happens |
|----------|-------------|
| `"3BHK Arera Colony 85L ready 9th floor"` | Adds to inventory |
| `"show hot leads"` | Lists hot prospects |
| `"all leads"` | Summary of all leads |
| `"show inventory"` | Lists all your properties |
| `"mark Rahul as closed"` | Updates lead status |
| `"what did Priya say?"` | Summarizes their conversation |

---

## Hot Lead Alert (What Broker Receives)

```
🔥 HOT LEAD ALERT

👤 Anjali Singh
📞 919876543210

💰 Budget: ₹58L
🏠 Looking for: 2BHK ready possession
📍 Area: Arera Colony
⏰ Timeline: By March

💬 Their last message:
"Can we visit this weekend?"

Reply "what did Anjali say?" to see full conversation.
```

---

## Folder Structure

```
src/
  index.js        — Express webhook server
  handler.js      — Routes broker vs customer messages
  brokerAgent.js  — Handles broker commands
  customerAgent.js — Talks to customers, qualifies leads
  whatsapp.js     — Sends messages via 360dialog
  db.js           — Supabase queries

supabase/
  schema.sql      — Run this once to set up your DB

.env.example      — Copy to .env and fill in your keys
```

---

## Costs (Per Broker/Month)

| Service | Cost |
|---------|------|
| 360dialog WhatsApp number | ~$5 |
| Railway hosting | Free tier / $5 |
| Supabase | Free tier |
| Claude API (1000 conversations) | ~$3-8 |
| **Total** | **~$10-20/month** |

Charge brokers ₹2,999/month. Margin is excellent.

---

## Scaling to Multiple Brokers

Each broker gets their own:
- 360dialog number  
- Row in a `brokers` table
- Isolated inventory and leads

The same codebase handles all of them — just add a `broker_id` column to inventory/leads tables and route by the receiving number.
