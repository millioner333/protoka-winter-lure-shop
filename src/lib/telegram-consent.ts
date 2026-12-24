import { advanceDialog, NAME_QUESTION, type DialogState } from "./telegram-dialog";

export const OFFER_LABEL = "1.Принимаю оферту ✅";
export const PRIVACY_LABEL = "2.Даю согласие на обработку данных ✅";
export const REMINDERS_YES = "Да, напоминать";
export const REMINDERS_NO = "Без напоминаний";
export const REMINDER_TEXT = "Вас ждут  в магазине !";
export const DOCUMENT_VERSION = "2026-12-24-v1";
// Set to null to switch the bot back to the plain three-question dialog.
export const APPROVED_DOCUMENT_VERSION: string | null = DOCUMENT_VERSION;
export const LEGAL_URL = "https://protoka-winter-lure-shop.lovable.app/legal";

export type ConsentState = DialogState & {
  legal_version?: string | null;
  offer_accepted_at?: string | null;
  privacy_accepted_at?: string | null;
  reminders_opt_in?: boolean;
};
export type ConsentEvent = "reset" | "offer" | "privacy" | "reminders_yes" | "reminders_no" | "captcha" | "form" | "stay" | "stop" | "cancel" | "support";

export function offerPrompt() {
  return `Перед заявкой прочитайте оферту: ${LEGAL_URL}#offer\nЕсли принимаете её условия, нажмите «${OFFER_LABEL}».\nДля отказа отправьте /cancel.`;
}
export function privacyPrompt() {
  return `Отдельно прочитайте согласие на обработку данных: ${LEGAL_URL}#privacy\nЕсли согласны, нажмите «${PRIVACY_LABEL}».\nДля отказа отправьте /cancel.`;
}
export const REMINDERS_PROMPT = `Получать три сообщения «${REMINDER_TEXT}» примерно через 5, 10 и 15 минут после заявки?\nВыберите «${REMINDERS_YES}» или «${REMINDERS_NO}». Отказ не мешает подать заявку. Остановить сообщения можно командой /stop.`;

// question: the example to show in this reply; expected: the answer to the example shown last time.
export type CaptchaContext = { question: string; expected: string };
export function captchaPrompt(question: string) {
  return `Проверка, что вы не робот: сколько будет ${question} ? Ответьте числом.`;
}

export function advanceConsentDialog(state: ConsentState | null, text: string, version = DOCUMENT_VERSION, captcha: CaptchaContext = { question: "2 + 3", expected: "5" }) {
  const value = text.trim();
  const base = {
    step: state?.step ?? "offer", name: state?.customer_name ?? "", phone: state?.phone ?? "",
    product: null as string | null, reply: "", event: "stay" as ConsentEvent,
    support: null as string | null,
  };
  if (/^\/stop(?:@\w+)?$/.test(value)) {
    return { ...base, event: "stop" as const, reply: "Напоминания остановлены. Уже отправленная заявка сохранена. Для новой заявки отправьте /start." };
  }
  if (value === "/cancel") {
    return { ...base, event: "cancel" as const, step: "cancelled", name: "", phone: "", reply: "Заполнение отменено, напоминания остановлены. Для новой заявки отправьте /start." };
  }
  if (/^\/support(?:@\w+)?(?:\s|$)/.test(value)) {
    const support = value.replace(/^\/support(?:@\w+)?\s*/, "").trim();
    if (!support || support.length > 1000) return { ...base, reply: "Для обращения продавцу отправьте /support и текст обращения (до 1000 символов). Можно задать вопрос о заявке или отозвать согласие на обработку данных." };
    return { ...base, event: "support" as const, support, reply: "Обращение передано продавцу. Он рассмотрит его и свяжется с вами." };
  }
  if (!state || /^\/start(?:@\w+)?(?:\s|$)/.test(value) || state.legal_version !== version) {
    return { ...base, event: "reset" as const, step: "offer", name: "", phone: "", reply: offerPrompt() };
  }
  if (state.step === "offer") {
    return value === OFFER_LABEL
      ? { ...base, event: "offer" as const, step: "privacy", reply: privacyPrompt() }
      : { ...base, reply: offerPrompt() };
  }
  if (state.step === "privacy") {
    return value === PRIVACY_LABEL && state.offer_accepted_at
      ? { ...base, event: "privacy" as const, step: "reminders", reply: REMINDERS_PROMPT }
      : { ...base, reply: privacyPrompt() };
  }
  if (!state.offer_accepted_at || !state.privacy_accepted_at) {
    return { ...base, event: "reset" as const, step: "offer", name: "", phone: "", reply: offerPrompt() };
  }
  if (state.step === "reminders") {
    if (value !== REMINDERS_YES && value !== REMINDERS_NO) return { ...base, reply: REMINDERS_PROMPT };
    return { ...base, event: value === REMINDERS_YES ? "reminders_yes" as const : "reminders_no" as const, step: "captcha", reply: captchaPrompt(captcha.question) };
  }
  if (state.step === "captcha") {
    return /^\d{1,2}$/.test(value) && value === captcha.expected
      ? { ...base, event: "captcha" as const, step: "name", name: "", phone: "", reply: NAME_QUESTION }
      : { ...base, reply: `Ответ неверный. ${captchaPrompt(captcha.question)}` };
  }
  if (state.step === "cancelled") return { ...base, reply: "Для новой заявки отправьте /start." };
  const next = advanceDialog(state, text);
  return { ...base, ...next, event: next.step !== state.step ? "form" as const : "stay" as const };
}

export function consentKeyboard(reply: string) {
  const labels = reply === offerPrompt() ? [OFFER_LABEL]
    : reply === privacyPrompt() ? [PRIVACY_LABEL]
    : reply === REMINDERS_PROMPT ? [REMINDERS_YES, REMINDERS_NO] : [];
  return labels.length
    ? { keyboard: labels.map((text) => [{ text }]), resize_keyboard: true, one_time_keyboard: true }
    : { remove_keyboard: true };
}

export function reminderDueTimes(createdAt: number) {
  return [5, 10, 15].map((minutes) => createdAt + minutes * 60_000);
}