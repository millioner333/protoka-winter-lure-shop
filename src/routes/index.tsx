import { createFileRoute } from "@tanstack/react-router";

import { CartBar, CartSheet } from "@/components/site/cart-sheet";
import { Catalog } from "@/components/site/catalog";
import { ContactSection } from "@/components/site/contact-form";
import { Hero, SiteFooter, SiteHeader, Story } from "@/components/site/sections";
import { CartProvider } from "@/lib/cart";

const TITLE = "Протока — силиконовые приманки для зимней рыбалки";
const DESCRIPTION =
  "Мягкие силиконовые приманки для ловли со льда: мотыль, нимфа, бокоплав и другие. Соберите корзину и оставьте заявку.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <CartProvider>
      <SiteHeader />
      <main>
        <Hero />
        <Story />
        <ContactSection />
        <Catalog />
      </main>
      <SiteFooter />
      <CartBar />
      <CartSheet />
    </CartProvider>
  );
}
