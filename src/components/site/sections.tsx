import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";

import heroImg from "@/assets/hero.jpg";
import storyHands from "@/assets/story-hands.jpg";
import storyIce from "@/assets/story-ice.jpg";
import storyWater from "@/assets/story-water.jpg";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";

import { CineStory } from "./cine-story";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" fill="none">
      <ellipse cx="20" cy="26" rx="14" ry="6.5" stroke="currentColor" strokeWidth="2.5" />
      <path d="M20 4v22" className="stroke-primary" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="20" cy="26" r="2.6" className="fill-primary" />
    </svg>
  );
}

export function SiteHeader() {
  const { count, setOpen } = useCart();
  return (
    <header className="fixed inset-x-0 top-0 z-40 bg-scrim-top">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#top" className="flex items-center gap-2.5 text-foreground">
          <LogoMark className="size-7" />
          <span className="font-display text-lg font-medium uppercase tracking-[0.3em]">
            Протока
          </span>
        </a>
        <nav className="flex items-center gap-6" aria-label="Основная навигация">
          <a
            href="#story"
            className="eyebrow hidden text-foreground/80 transition-colors hover:text-foreground sm:block"
          >
            История
          </a>
          <a
            href="#catalog"
            className="eyebrow hidden text-foreground/80 transition-colors hover:text-foreground sm:block"
          >
            Каталог
          </a>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="relative inline-flex size-11 items-center justify-center rounded-full border border-border bg-background/40 text-foreground backdrop-blur-md transition-colors hover:bg-background/70"
            aria-label={`Корзина, товаров: ${count}`}
          >
            <ShoppingBag className="size-5" />
            {count > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">
                {count}
              </span>
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}

export function Hero() {
  return (
    <section
      id="top"
      className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden"
    >
      {/* Phone: the photo fills the upper part and fades out so the angler stays above the headline.
          Wide screens: the photo is widened so the angler sits to the right of the headline. */}
      <div className="absolute left-0 top-0 -z-20 h-[74%] w-full mask-b-from-65% sm:h-full sm:mask-none lg:w-[125%]">
        <img
          src={heroImg}
          alt="Рыбак у лунки на замёрзшей протоке в синих сумерках"
          fetchPriority="high"
          loading="eager"
          width={1792}
          height={1008}
          className="hero-zoom size-full object-cover object-[45%_center]"
        />
      </div>
      <div className="snow absolute inset-0 -z-10 mask-b-from-40%" aria-hidden="true" />
      <div className="bg-scrim-bottom absolute inset-0 -z-10" />
      <div className="mx-auto grid w-full max-w-7xl items-end gap-10 px-5 pb-14 pt-24 sm:px-8 sm:pb-20 md:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)] md:gap-8">
        <div className="min-w-0">
          <a
            href="https://max.ru/se1000014393_1_bot"
            target="_blank"
            rel="noopener noreferrer"
            className="eyebrow inline-flex text-primary underline decoration-primary/40 underline-offset-8 transition-colors hover:text-foreground"
          >
            ЗАПИСЬ
          </a>
          <p className="eyebrow mt-4 text-primary">Силикон для зимней рыбалки</p>
          <h1 className="mt-4 font-display text-[clamp(3rem,13vw,7.5rem)] font-medium uppercase leading-[0.92] tracking-tight md:text-[clamp(3rem,8.5vw,7.5rem)]">
            {["Тишина.", "Лёд.", "Поклёвка."].map((line, i) => (
              <span
                key={line}
                className="rise block"
                style={{ animationDelay: `${0.25 + i * 0.22}s` }}
              >
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-6 max-w-md text-base text-foreground/80 sm:text-lg">
            Мягкие приманки, которые играют подо льдом как живые. Сделаны для тех, кто выходит на
            лёд затемно.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#catalog"
              className="inline-flex h-12 items-center justify-center rounded-md bg-primary px-7 font-display text-sm font-medium uppercase tracking-[0.18em] text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Смотреть каталог
            </a>
            <a
              href="#story"
              className="inline-flex h-12 items-center justify-center rounded-md border border-foreground/30 px-7 font-display text-sm font-medium uppercase tracking-[0.18em] text-foreground backdrop-blur-sm transition-colors hover:bg-foreground/10"
            >
              История
            </a>
          </div>
          <div className="relative mt-6 aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-lg border border-foreground/20 bg-background">
            <img
              src="/videos/protoka-green-motion.jpg"
              alt="Мужчина в чёрной одежде на фоне зелёного тумана"
              loading="eager"
              fetchPriority="high"
              width={1080}
              height={1920}
              className="absolute inset-0 size-full object-cover"
            />
            <video
              aria-label="Анимация из фотографии под каталогом"
              src="/videos/protoka-green-motion.mp4"
              poster="/videos/protoka-green-motion.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              width={1080}
              height={1920}
              className="relative size-full object-cover"
            />
          </div>
        </div>
        <video
          aria-label="Видео на главном экране Протоки"
          src="/videos/protoka-portrait.mp4"
          poster="/videos/protoka-portrait.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          width={768}
          height={1344}
          className="aspect-[4/7] w-full max-w-[360px] justify-self-center rounded-lg border border-foreground/20 bg-background object-contain md:max-h-[min(70svh,630px)] md:w-auto md:max-w-full md:justify-self-end"
        />
      </div>
    </section>
  );
}

export const CHAPTERS = [
  {
    n: "01",
    title: "Лёд",
    text: "Всё начинается с лунки. Чёрная вода, тонкая леска и мороз, от которого дубеет снасть. Мы делаем силикон, который на холоде остаётся мягким и послушным.",
    img: storyIce,
    alt: "Свежая лунка с тёмной водой и леской",
  },
  {
    n: "02",
    title: "Глубина",
    text: "Подо льдом рыба осторожна и ленива. Приманка должна шевелиться от малейшего кивка — и выглядеть так, как выглядит настоящий корм на течении протоки.",
    img: storyWater,
    alt: "Окунь подходит к красной приманке подо льдом",
  },
  {
    n: "03",
    title: "Рука",
    text: "Насадить за секунду, не снимая перчаток. Не возиться с живой насадкой, не греть её за пазухой. Только ты, мормышка и следующий подъём кивка.",
    img: storyHands,
    alt: "Руки в перчатках насаживают приманку на мормышку",
  },
] as const;

export function Story() {
  // The pinned, scroll-scrubbed version turns on after hydration and only when motion is welcome;
  // until then (and without JS) the plain chapter list below is what renders.
  const [cinematic, setCinematic] = useState(false);
  useEffect(() => {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setCinematic(true);
  }, []);
  if (cinematic) return <CineStory />;

  return (
    <section id="story" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-32">
      <div className="reveal max-w-2xl">
        <p className="eyebrow text-primary">История</p>
        <h2 className="mt-4 font-display text-4xl font-medium uppercase leading-none sm:text-6xl">
          Три метра до поклёвки
        </h2>
      </div>
      <div className="mt-14 space-y-16 sm:mt-24 sm:space-y-32">
        {CHAPTERS.map((chapter, index) => (
          <article
            key={chapter.n}
            className="reveal grid items-center gap-8 md:grid-cols-2 md:gap-16"
          >
            <div className={cn("overflow-hidden rounded-lg", index % 2 === 1 && "md:order-2")}>
              <img
                src={chapter.img}
                alt={chapter.alt}
                loading="lazy"
                width={1152}
                height={1440}
                className="aspect-[4/5] w-full object-cover"
              />
            </div>
            <div className="md:px-6">
              <p className="font-display text-7xl font-medium leading-none text-foreground/15 sm:text-9xl">
                {chapter.n}
              </p>
              <h3 className="mt-4 font-display text-3xl font-medium uppercase sm:text-5xl">
                {chapter.title}
              </h3>
              <p className="mt-5 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
                {chapter.text}
              </p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 pb-28 pt-10 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:pb-10">
        <div className="flex items-center gap-2.5">
          <LogoMark className="size-6" />
          <span className="font-display uppercase tracking-[0.3em]">Протока</span>
        </div>
        <nav className="flex gap-6 text-sm text-muted-foreground" aria-label="Навигация в подвале">
          <a href="#story" className="hover:text-foreground">
            История
          </a>
          <a href="#catalog" className="hover:text-foreground">
            Каталог
          </a>
          <a href="#contact" className="hover:text-foreground">
            Заявка
          </a>
          <a href="#top" className="hover:text-foreground">
            Наверх
          </a>
        </nav>
        <p className="text-sm text-muted-foreground">Силиконовые приманки для зимней рыбалки</p>
      </div>
    </footer>
  );
}
