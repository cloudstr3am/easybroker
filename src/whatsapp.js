// Sends messages via 360dialog WhatsApp Business API

const BASE_URL = "https://waba.360dialog.io/v1";

export async function sendWhatsApp(to, text) {
  if (!text) return;

  // 360dialog expects numbers without + prefix
  const phone = to.replace(/^\+/, "");

  const res = await fetch(`${BASE_URL}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "D360-API-KEY": process.env.DIALOG360_API_KEY,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone,
      type: "text",
      text: { body: text },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    console.error(`❌ WhatsApp send failed to ${phone}:`, err);
    throw new Error(`WhatsApp send failed: ${err}`);
  }

  console.log(`✅ Sent to ${phone}: ${text.slice(0, 50)}...`);
  return res.json();
}

// Send a WhatsApp template message (for first-time outreach)
export async function sendTemplate(to, templateName, params = []) {
  const phone = to.replace(/^\+/, "");

  const res = await fetch(`${BASE_URL}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "D360-API-KEY": process.env.DIALOG360_API_KEY,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: phone,
      type: "template",
      template: {
        name: templateName,
        language: { code: "en" },
        components: params.length
          ? [
              {
                type: "body",
                parameters: params.map((p) => ({ type: "text", text: p })),
              },
            ]
          : [],
      },
    }),
  });

  return res.json();
}
