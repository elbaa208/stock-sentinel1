import { CONFIG } from "../config.js";

export async function notify(text) {
  const { token, chatId } = CONFIG.telegram;
  if (!token || !chatId) {
    console.log("[تنبيه — Telegram غير مُعدّ]\n" + text + "\n");
    return;
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: false }),
    });
    if (!res.ok) console.error("Telegram error", res.status, await res.text());
  } catch (e) {
    console.error("Telegram exception:", e.message);
  }
}

export async function notifyStartup(text) {
  if (process.env.NOTIFY_STARTUP === "true") await notify(text);
  else console.log(text);
}
