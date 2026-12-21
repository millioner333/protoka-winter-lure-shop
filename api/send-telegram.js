export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      ok: false,
      error: "Method not allowed",
    });
  }

  try {
    const { name, phone, email, message } = req.body || {};

    if (!name || !phone) {
      return res.status(400).json({
        ok: false,
        error: "Имя и телефон обязательны",
      });
    }

    const text = [
      "🔔 Новая заявка с сайта",
      "",
      `👤 Имя: ${String(name).slice(0, 100)}`,
      `📞 Телефон: ${String(phone).slice(0, 50)}`,
      email ? `✉️ Email: ${String(email).slice(0, 120)}` : "",
      message ? `💬 Сообщение: ${String(message).slice(0, 1000)}` : "",
      "",
      `🌐 Источник: ${req.headers.origin || "сайт"}`,
    ]
      .filter(Boolean)
      .join("\n");

    const telegramResponse = await fetch(
      `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          chat_id: process.env.TELEGRAM_CHAT_ID,
          text,
        }),
      }
    );

    const telegramData = await telegramResponse.json();

    if (!telegramResponse.ok || !telegramData.ok) {
      console.error("Telegram error:", telegramData);

      return res.status(502).json({
        ok: false,
        error: "Не удалось отправить заявку в Telegram",
      });
    }

    return res.status(200).json({
      ok: true,
      message: "Заявка отправлена",
    });
  } catch (error) {
    console.error("Server error:", error);

    return res.status(500).json({
      ok: false,
      error: "Внутренняя ошибка сервера",
    });
  }
}