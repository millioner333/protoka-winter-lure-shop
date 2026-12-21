import { formatRub, type OrderLine } from "./catalog";

export type TelegramOrder = {
  id: string;
  name: string;
  phone: string;
  comment?: string | undefined;
  lines: OrderLine[];
  total: number;
};

export function formatTelegramOrder(order: TelegramOrder) {
  return [
    "Новая заявка · Протока",
    `№ ${order.id}`,
    `Имя: ${order.name}`,
    `Телефон: ${order.phone}`,
    "",
    ...order.lines.map((line) => `${line.name} мм × ${line.qty} — ${formatRub(line.sumRub)}`),
    "",
    `Итого: ${formatRub(order.total)}`,
    ...(order.comment ? [`Комментарий: ${order.comment}`] : []),
  ].join("\n");
}

export async function sendTelegramOrder(order: TelegramOrder): Promise<boolean> {
  const token = process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) {
    console.error("Telegram notification is not configured");
    return false;
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: "8619890195", text: formatTelegramOrder(order), link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    });
    // Never log the request URL, provider body or exception: they can contain credentials or customer data.
    if (!response.ok) {
      console.error("Telegram notification failed", { status: response.status });
      return false;
    }
    const result = await response.json() as { ok?: boolean };
    if (result.ok !== true) console.error("Telegram rejected notification");
    return result.ok === true;
  } catch {
    console.error("Telegram notification could not be delivered");
    return false;
  }
}