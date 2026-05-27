import { sendWhatsApp } from "./whatsapp.js";
import { getConversationHistory, saveMessage, getBrokerNumber } from "./db.js";
import { runBrokerAgent } from "./brokerAgent.js";
import { runCustomerAgent } from "./customerAgent.js";

export async function handleIncoming(msg) {
  // Extract message details from 360dialog payload
  const senderNumber = msg.from;
  const messageText = extractText(msg);
  const brokerNumber = await getBrokerNumber();

  if (!messageText) return; // ignore non-text for now (images, etc.)

  console.log(`📩 From: ${senderNumber} | Text: ${messageText}`);

  const isBroker = senderNumber === brokerNumber;

  // Save incoming message to history
  await saveMessage({
    sender: senderNumber,
    role: "user",
    content: messageText,
    isBroker,
  });

  // Get conversation history for context
  const history = await getConversationHistory(senderNumber);

  let reply;

  if (isBroker) {
    // Broker is commanding the system
    reply = await runBrokerAgent(messageText, history);
  } else {
    // A customer is inquiring
    reply = await runCustomerAgent(senderNumber, messageText, history);
  }

  // Send reply back on WhatsApp
  await sendWhatsApp(senderNumber, reply);

  // Save assistant reply
  await saveMessage({
    sender: senderNumber,
    role: "assistant",
    content: reply,
    isBroker,
  });
}

function extractText(msg) {
  if (msg.type === "text") return msg.text?.body;
  if (msg.type === "interactive") return msg.interactive?.button_reply?.title;
  return null;
}
