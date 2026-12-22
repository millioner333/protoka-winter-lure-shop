import { describe, expect, it, vi, afterEach } from "vitest";
import { advanceDialog, NAME_QUESTION, PHONE_QUESTION, PRODUCT_QUESTION } from "@/lib/telegram-dialog";
import { handleTelegramWebhook, validWebhookSecret, webhookSecret } from "@/lib/telegram-webhook.server";

afterEach(() => vi.unstubAllEnvs());
describe("Telegram application dialog", () => {
  it("asks the three questions one at a time and completes the application", () => {
    expect(advanceDialog(null, "/start").reply).toBe(NAME_QUESTION);
    const name = advanceDialog({ step: "name", customer_name: "", phone: "", last_update_id: 1 }, "Артём");
    expect(name.reply).toBe(PHONE_QUESTION);
    const phone = advanceDialog({ step: name.step, customer_name: name.name, phone: "", last_update_id: 2 }, "+79991234567");
    expect(phone.reply).toBe(PRODUCT_QUESTION);
    const done = advanceDialog({ step: phone.step, customer_name: phone.name, phone: phone.phone, last_update_id: 3 }, "Мотыль");
    expect(done).toMatchObject({ step: "done", name: "Артём", phone: "+79991234567", product: "Мотыль" });
  });
  it("does not advance for an invalid phone", () => {
    expect(advanceDialog({ step: "phone", customer_name: "Артём", phone: "", last_update_id: 2 }, "нет").step).toBe("phone");
  });
  it("starts a fresh application only after /start", () => {
    const done = { step: "done", customer_name: "Артём", phone: "+79991234567", last_update_id: 4 };
    expect(advanceDialog(done, "Ещё мотыль").product).toBeNull();
    expect(advanceDialog(done, "/start")).toMatchObject({ step: "name", name: "", phone: "", reply: NAME_QUESTION });
  });
  it("rejects empty products", () => {
    expect(advanceDialog({ step: "product", customer_name: "Артём", phone: "+79991234567", last_update_id: 3 }, " ").product).toBeNull();
  });
  it("authenticates before processing any update", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "fixture-only");
    expect(validWebhookSecret(webhookSecret("fixture-only"), "fixture-only")).toBe(true);
    expect((await handleTelegramWebhook(new Request("http://localhost/api/public/telegram/webhook", { method: "POST", body: "{}" }))).status).toBe(401);
  });
});