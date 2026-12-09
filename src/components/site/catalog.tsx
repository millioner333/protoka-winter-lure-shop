import { Minus, Plus } from "lucide-react";

import bokoplav from "@/assets/p-bokoplav.jpg";
import cherv from "@/assets/p-cherv.jpg";
import lichinka from "@/assets/p-lichinka.jpg";
import malek from "@/assets/p-malek.jpg";
import motyl from "@/assets/p-motyl.jpg";
import nimfa from "@/assets/p-nimfa.jpg";
import { useCart } from "@/lib/cart";
import { formatRub, PRODUCTS, type Product } from "@/lib/catalog";

export const PRODUCT_IMAGES: Record<string, string> = {
  "motyl-25": motyl,
  "nimfa-18": nimfa,
  "bokoplav-22": bokoplav,
  "lichinka-15": lichinka,
  "malek-40": malek,
  "cherv-50": cherv,
};

export function QtyStepper({ product, size = "md" }: { product: Product; size?: "sm" | "md" }) {
  const { qtyOf, setQty } = useCart();
  const qty = qtyOf(product.id);
  const btn =
    size === "md"
      ? "flex size-11 items-center justify-center text-foreground transition-colors hover:bg-accent"
      : "flex size-9 items-center justify-center text-foreground transition-colors hover:bg-accent";
  return (
    <div className="flex items-center justify-between rounded-md border border-input">
      <button
        type="button"
        className={btn}
        onClick={() => setQty(product.id, qty - 1)}
        aria-label={`Убрать одну упаковку: ${product.name}`}
      >
        <Minus className="size-4" />
      </button>
      <span className="min-w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite">
        {qty}
      </span>
      <button
        type="button"
        className={btn}
        onClick={() => setQty(product.id, qty + 1)}
        aria-label={`Добавить одну упаковку: ${product.name}`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

function ProductCard({ product }: { product: Product }) {
  const { qtyOf, setQty } = useCart();
  const inCart = qtyOf(product.id) > 0;
  return (
    <li className="reveal group flex flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="overflow-hidden">
        <img
          src={PRODUCT_IMAGES[product.id]}
          alt={`Приманка «${product.name}», ${product.sizeMm} мм`}
          loading="lazy"
          width={1024}
          height={1024}
          className="aspect-square w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
        />
      </div>
      <div className="flex flex-1 flex-col p-3.5 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="min-w-0 truncate font-display text-xl font-medium uppercase tracking-wide sm:text-2xl">
            {product.name}
          </h3>
          <span className="shrink-0 font-display text-base text-foreground/50 sm:text-lg">
            {product.sizeMm}
          </span>
        </div>
        <p className="mt-1.5 text-sm leading-snug text-muted-foreground">{product.tagline}</p>
        <p className="mt-3 text-xs uppercase tracking-wider text-muted-foreground">
          {product.sizeMm} мм · {product.pack} шт
        </p>
        <div className="mt-auto pt-4">
          <p className="mb-3 font-display text-2xl font-medium">{formatRub(product.priceRub)}</p>
          {inCart ? (
            <QtyStepper product={product} />
          ) : (
            <button
              type="button"
              onClick={() => setQty(product.id, 1)}
              className="flex h-11 w-full items-center justify-center rounded-md bg-primary font-display text-sm font-medium uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary/90"
              aria-label={`В корзину: ${product.name}`}
            >
              В корзину
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

export function Catalog() {
  return (
    <section id="catalog" className="border-t border-border">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-32">
        <div className="reveal flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow text-primary">Каталог</p>
            <h2 className="mt-4 font-display text-4xl font-medium uppercase leading-none sm:text-6xl">
              Шесть приманок
            </h2>
          </div>
          <p className="max-w-sm text-muted-foreground">
            Соберите корзину и оставьте телефон — мы свяжемся, чтобы подтвердить заказ.
          </p>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:mt-16 sm:gap-6 lg:grid-cols-3">
          {PRODUCTS.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </ul>
      </div>
    </section>
  );
}
