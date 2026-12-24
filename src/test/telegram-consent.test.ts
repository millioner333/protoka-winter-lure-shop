import { describe, expect, it } from "vitest";
import { chatCaptcha } from "@/lib/telegram-webhook.server";
import { advanceConsentDialog, DOCUMENT_VERSION, OFFER_LABEL, PRIVACY_LABEL, REMINDERS_YES, REMINDERS_NO, type ConsentState } from "@/lib/telegram-consent";

const accepted: ConsentState = { step: "name", customer_name: "", phone: "", last_update_id: 1, legal_version: DOCUMENT_VERSION, offer_accepted_at: "2026-12-24T13:00:00Z", privacy_accepted_at: "2026-12-24T13:01:00Z", reminders_opt_in: true };
const state = (step: string): ConsentState => ({ ...accepted, step });

describe("Separate Telegram confirmations", () => {
  it("starts at the offer without collecting a name", () => {
    expect(advanceConsentDialog(null, "Артём")).toMatchObject({ step: "offer", name: "", phone: "", event: "reset" });
  });
  it("does not accept the privacy confirmation instead of the offer", () => {
    expect(advanceConsentDialog(state("offer"), PRIVACY_LABEL)).toMatchObject({ step: "offer", event: "stay" });
  });
  it("records the two confirmations as separate events in order", () => {
    expect(advanceConsentDialog(state("offer"), OFFER_LABEL)).toMatchObject({ step: "privacy", event: "offer" });
    expect(advanceConsentDialog(state("privacy"), PRIVACY_LABEL)).toMatchObject({ step: "reminders", event: "privacy" });
  });
  it("does not collect personal details without both confirmations", () => {
    expect(advanceConsentDialog({ ...accepted, privacy_accepted_at: null }, "Артём")).toMatchObject({ step: "offer", name: "", event: "reset" });
  });
  it("allows declining reminders without blocking the application", () => {
    expect(advanceConsentDialog(state("reminders"), REMINDERS_NO)).toMatchObject({ step: "captcha", event: "reminders_no" });
  });
  it("requires an explicit choice to enable reminders", () => {
    expect(advanceConsentDialog(state("reminders"), "да")).toMatchObject({ step: "reminders", event: "stay" });
    expect(advanceConsentDialog(state("reminders"), REMINDERS_YES)).toMatchObject({ step: "captcha", event: "reminders_yes" });
  });
  it("asks the captcha after both confirmations and before the name", () => {
    const captcha = { question: "4 + 4", expected: "7" };
    const asked = advanceConsentDialog(state("reminders"), REMINDERS_NO, DOCUMENT_VERSION, captcha);
    expect(asked.reply).toContain("4 + 4");
    expect(advanceConsentDialog(state("captcha"), "Артём", DOCUMENT_VERSION, captcha)).toMatchObject({ step: "captcha", name: "", event: "stay" });
    expect(advanceConsentDialog(state("captcha"), "8", DOCUMENT_VERSION, captcha)).toMatchObject({ step: "captcha", event: "stay" });
    expect(advanceConsentDialog(state("captcha"), "7", DOCUMENT_VERSION, captcha)).toMatchObject({ step: "name", event: "captcha", reply: "Ваше имя ?" });
  });
  it("gives each chat message its own captcha example with a matching answer", () => {
    const first = chatCaptcha("fixture-only", 123, 10), second = chatCaptcha("fixture-only", 123, 11);
    expect(first).toEqual(chatCaptcha("fixture-only", 123, 10));
    expect([first.question, chatCaptcha("fixture-only", 124, 10).question, second.question].every((q) => /^[1-9] \+ [1-9]$/.test(q))).toBe(true);
    expect(first.answer).toBe(String(first.question.split(" + ").reduce((sum, n) => sum + Number(n), 0)));
    expect(() => chatCaptcha("", 123, 10)).toThrow();
  });
  it("asks the original three questions and then completes an application", () => {
    const name = advanceConsentDialog(accepted, "Артём");
    const phone = advanceConsentDialog({ ...accepted, step: name.step, customer_name: name.name }, "+79991234567");
    const product = advanceConsentDialog({ ...accepted, step: phone.step, customer_name: name.name, phone: phone.phone }, "Мотыль");
    expect([name.step, phone.step, product.step]).toEqual(["phone", "product", "done"]);
    expect(product).toMatchObject({ name: "Артём", phone: "+79991234567", product: "Мотыль", event: "form" });
  });
  it("stops reminders without creating another application", () => {
    expect(advanceConsentDialog({ ...accepted, step: "done" }, "/stop")).toMatchObject({ step: "done", event: "stop", product: null });
  });
  it("cancels a partially filled application", () => {
    expect(advanceConsentDialog({ ...accepted, step: "phone", customer_name: "Артём" }, "/cancel")).toMatchObject({ step: "cancelled", name: "", phone: "", product: null, event: "cancel" });
  });
  it("requires fresh confirmations for a new application or document version", () => {
    expect(advanceConsentDialog({ ...accepted, step: "done" }, "/start")).toMatchObject({ step: "offer", name: "", phone: "", event: "reset" });
    expect(advanceConsentDialog(accepted, "Артём", "new-version")).toMatchObject({ step: "offer", name: "", event: "reset" });
  });
  it("forwards a support request without changing the application", () => {
    expect(advanceConsentDialog(accepted, "/support Отзываю согласие")).toMatchObject({ step: "name", event: "support", product: null, support: "Отзываю согласие" });
  });
});