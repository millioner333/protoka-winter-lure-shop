import { z } from "zod";

import {
  OFFER_LABEL,
  PRIVACY_LABEL,
  REMINDERS_NO,
  REMINDERS_PROMPT,
  REMINDERS_YES,
  offerPrompt,
  privacyPrompt,
} from "./telegram-consent";

const maxUserSchema = z.object({
  user_id: z.number().int().safe(),
  is_bot: z.boolean(),
});

const maxMessageSchema = z.object({
  sender: maxUserSchema.nullish(),
  recipient: z.object({
    chat_type: z.string(),
    chat_id: z.number().int().safe().nullish(),
    user_id: z.number().int().safe().nullish(),
  }),
  timestamp: z.number().int().nonnegative().safe().optional(),
  body: z
    .object({
      mid: z.string().min(1).max(200),
      text: z.string().max(4000).nullish(),
    })
    .nullish(),
});

export const maxUpdateSchema = z.object({
  update_type: z.string(),
  timestamp: z.number().int().nonnegative().safe(),
  message: maxMessageSchema.nullish(),
  callback: z
    .object({
      callback_id: z.string().min(1).max(200),
      payload: z.string().max(1024).optional(),
      timestamp: z.number().int().nonnegative().safe().optional(),
      user: maxUserSchema,
    })
    .optional(),
  user: maxUserSchema.optional(),
  chat_id: z.number().int().safe().optional(),
});

export type MaxUpdate = z.infer<typeof maxUpdateSchema>;
export type MaxDialogEvent = {
  userId: number;
  updateKey: string;
  updateAt: number;
  text: string;
  silent: boolean;
};

export function extractMaxDialogEvent(update: MaxUpdate): MaxDialogEvent | null {
  if (
    (update.update_type === "bot_started" || update.update_type === "bot_stopped") &&
    update.user &&
    !update.user.is_bot
  ) {
    return {
      userId: update.user.user_id,
      updateKey: `${update.update_type}:${update.user.user_id}:${update.timestamp}`,
      updateAt: update.timestamp,
      text: update.update_type === "bot_started" ? "/start" : "/stop",
      silent: update.update_type === "bot_stopped",
    };
  }

  if (
    update.update_type === "message_callback" &&
    update.callback &&
    !update.callback.user.is_bot
  ) {
    return {
      userId: update.callback.user.user_id,
      updateKey: `callback:${update.callback.callback_id}`,
      updateAt: update.callback.timestamp ?? update.timestamp,
      text: update.callback.payload ?? "",
      silent: false,
    };
  }

  if (update.update_type !== "message_created") return null;
  const message = update.message;
  const sender = message?.sender;
  const body = message?.body;
  if (!message || !sender || sender.is_bot || message.recipient.chat_type !== "dialog" || !body)
    return null;

  return {
    userId: sender.user_id,
    updateKey: `message:${body.mid}`,
    updateAt: message.timestamp ?? update.timestamp,
    text: body.text ?? "",
    silent: false,
  };
}

export function maxMessageAttachments(reply: string) {
  const labels =
    reply === offerPrompt()
      ? [OFFER_LABEL]
      : reply === privacyPrompt()
        ? [PRIVACY_LABEL]
        : reply === REMINDERS_PROMPT
          ? [REMINDERS_YES, REMINDERS_NO]
          : [];

  return labels.length
    ? [
        {
          type: "inline_keyboard",
          payload: {
            buttons: labels.map((text) => [{ type: "callback", text, payload: text }]),
          },
        },
      ]
    : [];
}
