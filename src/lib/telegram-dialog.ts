import { z } from "zod";

export const telegramUpdateSchema = z.object({
  update_id: z.number().int().nonnegative().safe(),
  message: z.object({
    chat: z.object({ id: z.number().int().safe(), type: z.string() }),
    from: z.object({ id: z.number().int().safe(), is_bot: z.boolean().optional() }).optional(),
    text: z.string().max(4096).optional(),
    contact: z.object({ phone_number: z.string().max(30), user_id: z.number().int().safe().optional() }).optional(),
  }).optional(),
});

export type DialogState = { step: string; customer_name: string; phone: string; last_update_id: number };
export const NAME_QUESTION = "Ваше имя ?";
export const PHONE_QUESTION = "Ваш номер телефона ?";
export const PRODUCT_QUESTION = "Какой продукт вас интересует ?";

export function advanceDialog(state: DialogState | null, text: string) {
  const current = state ?? { step: "name", customer_name: "", phone: "", last_update_id: -1 };
  const value = text.trim();
  const result = { step: current.step, name: current.customer_name, phone: current.phone, product: null as string | null, reply: "" };
  if (!state || /^\/start(?:@\w+)?(?:\s|$)/.test(value) || value === "/cancel") {
    return { ...result, step: "name", name: "", phone: "", reply: NAME_QUESTION };
  }
  if (current.step === "name") {
    if (value.length < 2 || value.length > 80 || value.startsWith("/")) return { ...result, reply: `Укажите имя от 2 до 80 символов.\n${NAME_QUESTION}` };
    return { ...result, step: "phone", name: value, reply: PHONE_QUESTION };
  }
  if (current.step === "phone") {
    if (!/^\+?[\d\s()-]{7,20}$/.test(value) || value.replace(/\D/g, "").length < 7) return { ...result, reply: `Укажите корректный номер телефона.\n${PHONE_QUESTION}` };
    return { ...result, step: "product", phone: value, reply: PRODUCT_QUESTION };
  }
  if (current.step === "product") {
    if (!value || value.length > 500 || value.startsWith("/")) return { ...result, reply: `Напишите название продукта (до 500 символов).\n${PRODUCT_QUESTION}` };
    return { ...result, step: "done", product: value, reply: "Спасибо! Заявка принята. Мы свяжемся с вами по указанному телефону. Для новой заявки отправьте /start." };
  }
  return { ...result, reply: "Ваша заявка уже принята. Для новой заявки отправьте /start." };
}