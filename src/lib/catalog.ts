import { z } from "zod";

export type Product = {
  id: string;
  name: string;
  tagline: string;
  sizeMm: number;
  pack: number;
  priceRub: number;
};

export const PRODUCTS: readonly Product[] = [
  { id: "motyl-25", name: "Мотыль", tagline: "Рубиновый, тонкий, для осторожной плотвы", sizeMm: 25, pack: 30, priceRub: 290 },
  { id: "nimfa-18", name: "Нимфа", tagline: "Оливковая, с подвижным хвостом", sizeMm: 18, pack: 20, priceRub: 320 },
  { id: "bokoplav-22", name: "Бокоплав", tagline: "Янтарный рачок для окуня и леща", sizeMm: 22, pack: 24, priceRub: 340 },
  { id: "lichinka-15", name: "Личинка", tagline: "Светится в глубине и в сумерках", sizeMm: 15, pack: 40, priceRub: 260 },
  { id: "malek-40", name: "Малёк", tagline: "Перламутровый, под балансир и отводной", sizeMm: 40, pack: 10, priceRub: 380 },
  { id: "cherv-50", name: "Червь", tagline: "Длинный, кольчатый, для крупной рыбы", sizeMm: 50, pack: 15, priceRub: 310 },
];

export type CartItem = { id: string; qty: number };
export type OrderLine = { id: string; name: string; qty: number; priceRub: number; sumRub: number };

/** Turns cart items into priced lines from the catalog; unknown products are rejected. */
export function resolveLines(items: readonly CartItem[]): OrderLine[] {
  return items.map((item) => {
    const product = PRODUCTS.find((p) => p.id === item.id);
    if (!product) throw new Error(`Unknown product: ${item.id}`);
    return {
      id: product.id,
      name: `${product.name} ${product.sizeMm}`,
      qty: item.qty,
      priceRub: product.priceRub,
      sumRub: product.priceRub * item.qty,
    };
  });
}

export function calcTotal(items: readonly CartItem[]): number {
  return resolveLines(items).reduce((sum, line) => sum + line.sumRub, 0);
}

export function formatRub(value: number): string {
  return `${new Intl.NumberFormat("ru-RU").format(value)} ₽`;
}

export const orderSchema = z.object({
  name: z.string().trim().min(2, "Укажите имя").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, "Укажите телефон"),
  comment: z.string().trim().max(500).optional(),
  captchaToken: z.string().min(1, "Загрузите проверку").max(512),
  captchaAnswer: z.string().trim().regex(/^\d{1,2}$/, "Решите простой пример"),
  website: z.string().max(200).optional(),
  items: z
    .array(z.object({ id: z.string().max(40), qty: z.number().int().min(1).max(99) }))
    .min(1)
    .max(20),
});
