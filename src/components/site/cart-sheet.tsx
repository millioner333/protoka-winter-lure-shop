import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { formatRub, orderSchema, PRODUCTS } from "@/lib/catalog";
import { getOrderCaptcha, submitOrder } from "@/lib/orders.functions";

import { PRODUCT_IMAGES, QtyStepper } from "./catalog";

export function CartBar() {
  const { count, total, setOpen, open } = useCart();
  if (count === 0 || open) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 backdrop-blur-md sm:inset-x-auto sm:bottom-6 sm:right-6 sm:rounded-lg sm:border">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-between gap-6 px-5 py-3.5 text-left"
      >
        <span className="text-sm text-muted-foreground">
          В корзине: {count} ·{" "}
          <span className="font-semibold text-foreground">{formatRub(total)}</span>
        </span>
        <span className="rounded-md bg-primary px-4 py-2 font-display text-sm font-medium uppercase tracking-[0.16em] text-primary-foreground">
          Оформить
        </span>
      </button>
    </div>
  );
}

export function CartSheet() {
  const { items, total, open, setOpen, clear } = useCart();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [captcha, setCaptcha] = useState<{ question: string; token: string } | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [website, setWebsite] = useState("");

  const loadCaptcha = useServerFn(getOrderCaptcha);
  const captchaMutation = useMutation({
    mutationFn: loadCaptcha,
    onSuccess: (result) => { setCaptcha(result); setCaptchaAnswer(""); },
    onError: () => { setCaptcha(null); setFormError("Не удалось загрузить проверку. Нажмите «Новый пример»."); },
  });
  const refreshCaptcha = captchaMutation.mutate;
  useEffect(() => {
    if (open) { setCaptcha(null); refreshCaptcha({}); }
  }, [open, refreshCaptcha]);

  const send = useServerFn(submitOrder);
  const mutation = useMutation({
    mutationFn: send,
    onSuccess: (result) => {
      if (result.ok) {
        setSent(true);
        clear();
        setComment("");
      } else {
        setFormError("message" in result ? result.message ?? "Не удалось отправить заявку. Попробуйте ещё раз." : "Не удалось отправить заявку. Попробуйте ещё раз.");
        setCaptcha(null);
        refreshCaptcha({});
      }
    },
    onError: () => setFormError("Не удалось отправить заявку. Попробуйте ещё раз."),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const parsed = orderSchema.safeParse({
      name,
      phone,
      comment: comment.trim() || undefined,
      items,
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
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setSent(false);
      }}
    >
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b border-border p-5 text-left">
          <SheetTitle className="font-display text-2xl font-medium uppercase tracking-wide">
            Корзина
          </SheetTitle>
          <SheetDescription>
            Оставьте контакты — мы свяжемся, чтобы подтвердить заказ.
          </SheetDescription>
        </SheetHeader>

        {sent ? (
          <div
            className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"
            role="status"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Check className="size-7" />
            </span>
            <p className="font-display text-2xl font-medium uppercase">Заявка принята</p>
            <p className="text-muted-foreground">Мы свяжемся с вами по указанному телефону.</p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="mt-2 h-11 rounded-md border border-input px-6 font-display text-sm uppercase tracking-[0.16em] hover:bg-accent"
            >
              Вернуться на сайт
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <p className="text-muted-foreground">В корзине пока пусто.</p>
            <a
              href="#catalog"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 items-center rounded-md bg-primary px-6 font-display text-sm font-medium uppercase tracking-[0.16em] text-primary-foreground hover:bg-primary/90"
            >
              В каталог
            </a>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border px-5">
              {items.map((item) => {
                const product = PRODUCTS.find((p) => p.id === item.id);
                if (!product) return null;
                return (
                  <li
                    key={item.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-4"
                  >
                    <img
                      src={PRODUCT_IMAGES[product.id]}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                      className="size-16 shrink-0 rounded-md object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg uppercase">
                        {product.name} {product.sizeMm}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatRub(product.priceRub * item.qty)}
                      </p>
                    </div>
                    <div className="w-28 shrink-0">
                      <QtyStepper product={product} size="sm" />
                    </div>
                  </li>
                );
              })}
            </ul>

            <form
              onSubmit={onSubmit}
              className="mt-auto space-y-4 border-t border-border p-5"
              noValidate
            >
              <div className="flex items-baseline justify-between">
                <span className="text-muted-foreground">Итого</span>
                <span className="font-display text-3xl font-medium">{formatRub(total)}</span>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="order-name">Имя</Label>
                <Input
                  id="order-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                  maxLength={80}
                  className="h-11 text-base"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="order-phone">Телефон</Label>
                <Input
                  id="order-phone"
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
                <Label htmlFor="order-comment">Комментарий</Label>
                <Textarea
                  id="order-comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  maxLength={500}
                  rows={2}
                  className="text-base"
                />
              </div>
              {formError && (
                <p className="text-sm text-destructive" role="alert">
                  {formError}
                </p>
              )}
              <div className="space-y-2 rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="order-captcha">Проверка: {captcha ? `${captcha.question} = ?` : "загрузка…"}</Label>
                  <button type="button" disabled={captchaMutation.isPending || mutation.isPending} onClick={() => { setCaptcha(null); refreshCaptcha({}); }} className="shrink-0 text-xs text-primary underline disabled:opacity-60">
                    Новый пример
                  </button>
                </div>
                <Input id="order-captcha" aria-label="Ответ на пример" value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} inputMode="numeric" autoComplete="off" maxLength={2} className="h-11 text-base" required />
                <p className="text-xs text-muted-foreground">Простая защита от автоматических заявок.</p>
              </div>
              <div className="hidden" aria-hidden="true">
                <label htmlFor="order-website">Сайт</label>
                <input id="order-website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>
              <button
                type="submit"
                disabled={mutation.isPending || captchaMutation.isPending || !captcha}
                className="flex h-12 w-full items-center justify-center rounded-md bg-primary font-display text-sm font-medium uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
              >
                {mutation.isPending ? "Отправляем…" : "Отправить заявку"}
              </button>
            </form>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
