import { afterEach, describe, expect, it, vi } from "vitest";
import { createCaptcha, verifyCaptcha } from "@/lib/captcha.server";
import { orderSchema, resolveLines } from "@/lib/catalog";
import { contactSchema } from "@/lib/contact";
import { formatTelegramContact, formatTelegramOrder, sendTelegramContact, sendTelegramOrder } from "@/lib/telegram.server";

const fixtureKey = "test-only-not-a-real-secret";
function answer(question: string) { return String(question.split(" + ").reduce((sum, n) => sum + Number(n), 0)); }
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("light captcha", () => {
  it("accepts the correct answer", () => {
    const challenge = createCaptcha(fixtureKey, 1000);
    expect(verifyCaptcha(challenge.token, answer(challenge.question), fixtureKey, 1001)).toMatch(/^[0-9a-f-]{36}$/);
  });
  it("rejects a wrong answer", () => {
    const challenge = createCaptcha(fixtureKey, 1000);
    expect(verifyCaptcha(challenge.token, "99", fixtureKey, 1001)).toBeNull();
  });
  it("rejects an expired challenge", () => {
    const challenge = createCaptcha(fixtureKey, 1000);
    expect(verifyCaptcha(challenge.token, answer(challenge.question), fixtureKey, 301000)).toBeNull();
  });
  it("rejects a forged challenge", () => {
    const challenge = createCaptcha(fixtureKey, 1000);
    expect(verifyCaptcha(`A${challenge.token.slice(1, -5)}XXXXX`, answer(challenge.question), fixtureKey, 1001)).toBeNull();
  });
  it("requires captcha fields on order submissions", () => {
    expect(orderSchema.safeParse({ name: "Тест", phone: "+79990000000", items: [{ id: "motyl-25", qty: 1 }] }).success).toBe(false);
  });
});

describe("Telegram notification", () => {
  const order = { id: "test-order", name: "Тест", phone: "+79990000000", comment: "Тестовая заявка", lines: resolveLines([{ id: "motyl-25", qty: 2 }]), total: 580 };
  it("includes contacts, server-priced lines and total", () => {
    const text = formatTelegramOrder(order);
    expect(text).toContain(order.phone);
    expect(text).toContain("Мотыль 25 мм × 2 — 580 ₽");
    expect(text).toContain("Итого: 580 ₽");
    expect(text).toContain(order.comment);
  });
  it("sends only to the owner's chosen chat", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-fixture");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendTelegramOrder(order)).toBe(true);
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body ?? "{}");
    expect(body.chat_id).toBe("8619890195");
    expect(body.text).toBe(formatTelegramOrder(order));
  });
  it("reports delivery failure without throwing", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-fixture");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ok: false }, { status: 403 })));
    expect(await sendTelegramOrder(order)).toBe(false);
  });
  it("sends bottom-form requests to the same chat with name, phone and message", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-fixture");
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    const contact = { id: "test-contact", name: "Тест", phone: "+79990000000", message: "Перезвоните" };
    expect(await sendTelegramContact(contact)).toBe(true);
    const body = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body ?? "{}");
    expect(body.chat_id).toBe("8619890195");
    expect(body.text).toBe(formatTelegramContact(contact));
    expect(body.text).toContain("+79990000000");
    expect(body.text).toContain("Перезвоните");
  });
  it("requires name, phone and captcha on the bottom form", () => {
    expect(contactSchema.safeParse({ name: "Тест", phone: "+79990000000" }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "", phone: "+79990000000", captchaToken: "t", captchaAnswer: "5" }).success).toBe(false);
    expect(contactSchema.safeParse({ name: "Тест", phone: "+79990000000", captchaToken: "t", captchaAnswer: "5" }).success).toBe(true);
  });
});
