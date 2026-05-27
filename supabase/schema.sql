-- ============================================
-- WhatsApp AI CRM — Supabase Schema
-- Run this in your Supabase SQL editor
-- ============================================

-- Broker config (phone number, name, etc.)
create table config (
  key text primary key,
  value text not null
);

-- Insert your broker's WhatsApp number here
insert into config (key, value) values 
  ('broker_phone', '919XXXXXXXXX'),  -- broker's personal number (without +)
  ('broker_name', 'Rajesh Properties');

-- ============================================
-- Property Inventory
-- ============================================
create table inventory (
  id uuid primary key default gen_random_uuid(),
  title text not null,              -- "3BHK Arera Colony"
  price bigint,                     -- in rupees e.g. 8500000
  location text,                    -- "Arera Colony, Bhopal"
  type text,                        -- "2BHK", "3BHK", "Plot", "Commercial"
  status text default 'ready',      -- "ready" | "under_construction"
  floor text,                       -- "9th floor"
  area_sqft int,                    -- carpet area
  parking boolean default true,
  facing text,                      -- "East", "North"
  possession_date text,             -- "March 2025"
  notes text,                       -- any extra details
  active boolean default true,      -- set false to remove from AI answers
  created_at timestamptz default now()
);

-- ============================================
-- Customer Leads
-- ============================================
create table leads (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,       -- customer WhatsApp number
  name text,                        -- extracted by AI
  status text default 'cold',       -- "hot" | "warm" | "cold" | "closed" | "lost"
  budget bigint,                    -- max budget in rupees
  requirement text,                 -- "2BHK ready possession"
  preferred_location text,          -- "Arera Colony"
  timeline text,                    -- "3 months", "immediate"
  last_message text,                -- last thing they said
  last_seen timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ============================================
-- Conversation Messages
-- ============================================
create table messages (
  id uuid primary key default gen_random_uuid(),
  sender_phone text not null,
  role text not null,               -- "user" | "assistant"
  content text not null,
  is_broker boolean default false,
  created_at timestamptz default now()
);

-- Index for fast history lookups
create index messages_sender_idx on messages(sender_phone, created_at desc);
create index leads_status_idx on leads(status);
create index leads_phone_idx on leads(phone);

-- ============================================
-- Useful views
-- ============================================

-- Hot leads summary (broker can query this)
create view hot_leads_summary as
select 
  phone,
  name,
  status,
  budget,
  requirement,
  preferred_location,
  timeline,
  last_message,
  last_seen
from leads
where status = 'hot'
order by last_seen desc;

-- Today's activity
create view todays_activity as
select
  l.phone,
  l.name,
  l.status,
  count(m.id) as message_count,
  max(m.created_at) as last_activity
from leads l
join messages m on m.sender_phone = l.phone
where m.created_at > now() - interval '24 hours'
  and m.is_broker = false
group by l.phone, l.name, l.status
order by last_activity desc;
