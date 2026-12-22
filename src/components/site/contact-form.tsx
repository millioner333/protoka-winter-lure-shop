import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { contactSchema } from "@/lib/contact";
import { submitContact } from "@/lib/contact.functions";
import { getOrderCaptcha } from "@/lib/orders.functions";

const FAILED = "Не удалось отправить заявку. Попробуйте ещё раз.";

export function ContactSection() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [captcha, setCaptcha] = useState<{ question: string; token: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const loadCaptcha = useServerFn(getOrderCaptcha);
  const captchaMutation = useMutation({
    mutationFn: loadCaptcha,
    onSuccess: (result) => {
      setCaptcha(result);
      setCaptchaAnswer("");
    },
    onError: () => {
      setCaptcha(null);
      setFormError("Не удалось загрузить проверку. Нажмите «Новый пример».");
    },
  });
  const refreshCaptcha = captchaMutation.mutate;
  useEffect(() => {
    refreshCaptcha({});
  }, [refreshCaptcha]);

  const send = useServerFn(submitContact);
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (result.ok) {
        setSent(true);
        setName("");
        setPhone("");
        setMessage("");
      } else {
        setFormError(result.message);
      }
      setCaptcha(null);
      refreshCaptcha({});
    },
    onError: () => setFormError(FAILED),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = contactSchema.safeParse({
      name,
      phone,
      message: message.trim() || undefined,
      captchaToken: captcha?.token ?? "",
      captchaAnswer,
      website,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Проверьте данные");
      return;
    }
    mutation.mutate({ data: parsed.data });
  }

  return (
    <section id="contact" className="border-t border-border">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 sm:px-8 sm:py-28 md:grid-cols-2 md:gap-16">
        <div className="reveal">
          <p className="eyebrow text-primary">Заявка</p>
          <h2 className="mt-4 font-display text-4xl font-medium uppercase leading-none sm:text-6xl">
            Оставьте заявку
          </h2>
          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Напишите, что вас интересует, — мы перезвоним, подскажем с выбором приманок и ответим
            на вопросы.
          </p>
          <a
            href="https://t.me/testtt3ebot"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-md border border-primary px-7 font-display text-sm font-medium uppercase tracking-[0.18em] text-primary transition-colors hover:bg-primary/10"
          >
            Telegram
          </a>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
            После отправки заявка автоматически поступит нам в Telegram. Открывать бота для
            отправки формы не нужно.
          </p>
        </div>

        {sent ? (
          <div
            className="flex flex-col items-start justify-center gap-4 rounded-lg border border-border p-6 sm:p-8"
            role="status"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-7" />
            </span>
            <p className="font-display text-2xl font-medium uppercase">Заявка отправлена</p>
            <p className="text-muted-foreground">Мы свяжемся с вами по указанному телефону.</p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="mt-2 h-11 rounded-md border border-input px-6 font-display text-sm uppercase tracking-[0.16em] hover:bg-accent"
            >
              Отправить ещё одну
            </button>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-lg border border-border p-5 sm:p-8"
            noValidate
            aria-label="Форма заявки"
          >
            <div className="space-y-1.5">
              <Label htmlFor="contact-name">Имя</Label>
              <Input
                id="contact-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={80}
                className="h-11 text-base"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-phone">Телефон</Label>
              <Input
                id="contact-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                maxLength={20}
                className="h-11 text-base"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="contact-message">Сообщение</Label>
              <Textarea
                id="contact-message"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1000}
                rows={4}
                className="text-base"
              />
            </div>
            <div className="space-y-2 rounded-md border border-border p-3">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <Label htmlFor="contact-captcha" className="min-w-0">
                  Проверка: {captcha ? `${captcha.question} = ?` : "загрузка…"}
                </Label>
                <button
                  type="button"
                  disabled={captchaMutation.isPending || mutation.isPending}
                  onClick={() => {
                    setCaptcha(null);
                    refreshCaptcha({});
                  }}
                  className="shrink-0 text-xs text-primary underline disabled:opacity-60"
                >
                  Новый пример
                </button>
              </div>
              <Input
                id="contact-captcha"
                value={captchaAnswer}
                onChange={(e) => setCaptchaAnswer(e.target.value)}
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                className="h-11 text-base"
                required
              />
              <p className="text-xs text-muted-foreground">Простая защита от автоматических заявок.</p>
            </div>
            <div className="hidden" aria-hidden="true">
              <label htmlFor="contact-website">Сайт</label>
              <input
                id="contact-website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
            {formError && (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            )}
            <button
              type="submit"
              disabled={mutation.isPending || captchaMutation.isPending || !captcha}
              className="flex h-12 w-full items-center justify-center rounded-md bg-primary font-display text-sm font-medium uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
            >
              {mutation.isPending ? "Отправляем…" : "Отправить заявку"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
