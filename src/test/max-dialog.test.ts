import { describe, expect, it } from "vitest";

import { maxCaptcha, maxWebhookSecret, validMaxWebhookSecret } from "@/lib/max-api.server";
import { extractMaxDialogEvent, maxMessageAttachments, maxUpdateSchema } from "@/lib/max-dialog";
import { OFFER_LABEL, offerPrompt } from "@/lib/telegram-consent";

describe("MAX dialog events", () => {
  it("starts the dialog when the user starts the bot", () => {
    const update = maxUpdateSchema.parse({
      update_type: "bot_started",
      timestamp: 100,
      user: { user_id: 42, is_bot: false },
    });
    expect(extractMaxDialogEvent(update)).toEqual({
      userId: 42,
      updateKey: "bot_started:42:100",
      updateAt: 100,
      text: "/start",
      silent: false,
    });
  });

  it("uses the message ID for idempotency and accepts only private user messages", () => {
    const update = maxUpdateSchema.parse({
      update_type: "message_created",
      timestamp: 100,
      message: {
        sender: { user_id: 42, is_bot: false },
        recipient: { chat_type: "dialog" },
        timestamp: 101,
        body: { mid: "message-1", text: "Артём" },
      },
    });
    expect(extractMaxDialogEvent(update)).toMatchObject({
      userId: 42,
      updateKey: "message:message-1",
      updateAt: 101,
      text: "Артём",
    });
    expect(
      extractMaxDialogEvent({
        ...update,
        message: { ...update.message!, recipient: { chat_type: "chat" } },
      }),
    ).toBeNull();
  });

  it("turns a callback button into the exact consent label", () => {
    const update = maxUpdateSchema.parse({
      update_type: "message_callback",
      timestamp: 200,
      callback: {
        callback_id: "callback-1",
        payload: OFFER_LABEL,
        user: { user_id: 42, is_bot: false },
      },
    });
    expect(extractMaxDialogEvent(update)).toMatchObject({ text: OFFER_LABEL, userId: 42 });
    expect(maxMessageAttachments(offerPrompt())).toEqual([
      {
        type: "inline_keyboard",
        payload: { buttons: [[{ type: "callback", text: OFFER_LABEL, payload: OFFER_LABEL }]] },
      },
    ]);
  });

  it("derives a repeatable captcha and verifies the webhook secret", () => {
    const first = maxCaptcha("fixture-only", 42, "message-1");
    expect(first).toEqual(maxCaptcha("fixture-only", 42, "message-1"));
    expect(first.answer).toBe(
      String(first.question.split(" + ").reduce((sum, n) => sum + Number(n), 0)),
    );
    const secret = maxWebhookSecret("fixture-token");
    expect(validMaxWebhookSecret(secret, "fixture-token")).toBe(true);
    expect(validMaxWebhookSecret("wrong", "fixture-token")).toBe(false);
  });
});
