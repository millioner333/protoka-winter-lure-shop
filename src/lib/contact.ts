import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя").max(80, "Имя слишком длинное"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, "Укажите телефон"),
  message: z.string().trim().max(1000, "Сообщение слишком длинное").optional(),
  captchaToken: z.string().min(1, "Загрузите проверку").max(512),
  captchaAnswer: z.string().trim().regex(/^\d{1,2}$/, "Решите простой пример"),
  website: z.string().max(200).optional(),
});
