import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// ── Broker config ──────────────────────────────────────────────────

export async function getBrokerNumber() {
  // Cache in memory after first load
  if (getBrokerNumber._cache) return getBrokerNumber._cache;

  const { data } = await supabase
    .from("config")
    .select("value")
    .eq("key", "broker_phone")
    .single();

  getBrokerNumber._cache = data?.value || process.env.BROKER_PHONE;
  return getBrokerNumber._cache;
}

// ── Inventory ──────────────────────────────────────────────────────

export async function getInventory() {
  const { data, error } = await supabase
    .from("inventory")
    .select("*")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (error) console.error("getInventory error:", error);
  return data || [];
}

export async function addInventory(property) {
  const { data, error } = await supabase
    .from("inventory")
    .insert({ ...property, active: true })
    .select()
    .single();

  if (error) console.error("addInventory error:", error);
  return data;
}

// ── Leads ──────────────────────────────────────────────────────────

export async function getLead(phone) {
  const { data } = await supabase
    .from("leads")
    .select("*")
    .eq("phone", phone)
    .single();

  return data || null;
}

export async function getLeads(status = null) {
  let query = supabase
    .from("leads")
    .select("*")
    .order("last_seen", { ascending: false });

  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) console.error("getLeads error:", error);
  return data || [];
}

export async function upsertLead(phone, updates) {
  const { data, error } = await supabase
    .from("leads")
    .upsert(
      { phone, ...updates, updated_at: new Date().toISOString() },
      { onConflict: "phone" }
    )
    .select()
    .single();

  if (error) console.error("upsertLead error:", error);
  return data;
}

export async function updateLead(phone, updates) {
  const { data, error } = await supabase
    .from("leads")
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq("phone", phone)
    .select()
    .single();

  if (error) console.error("updateLead error:", error);
  return data;
}

// ── Conversation History ───────────────────────────────────────────

export async function saveMessage({ sender, role, content, isBroker }) {
  const { error } = await supabase.from("messages").insert({
    sender_phone: sender,
    role,
    content,
    is_broker: isBroker,
    created_at: new Date().toISOString(),
  });

  if (error) console.error("saveMessage error:", error);
}

export async function getConversationHistory(phone, limit = 20) {
  const { data, error } = await supabase
    .from("messages")
    .select("role, content, created_at")
    .eq("sender_phone", phone)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error) console.error("getConversationHistory error:", error);
  return data || [];
}
