import { useEffect, useRef } from "react";

import { CHAPTERS } from "./sections";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Pinned story: the stage sticks to the screen while scroll progress scrubs through the chapters.
 * Each next photo opens through a growing circle, like an ice hole.
 */
export function CineStory() {
  const sectionRef = useRef<HTMLElement>(null);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const textRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let frame = 0;
    const last = CHAPTERS.length - 1;

    const update = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      const t = (span > 0 ? clamp01(-rect.top / span) : 0) * CHAPTERS.length;

      CHAPTERS.forEach((_, i) => {
        const image = imageRefs.current[i];
        const text = textRefs.current[i];
        const bar = barRefs.current[i];
        const open = i === 0 ? 1 : clamp01((t - (i - 0.4)) / 0.4);
        if (image) {
          if (i > 0)
            image.style.clipPath = `circle(${(open * open * 80).toFixed(2)}vmax at 50% 46%)`;
          const drift = clamp01((t - (i - 0.4)) / 1.4);
          image.style.transform = `scale(${(1.2 - 0.2 * drift).toFixed(4)})`;
        }
        if (text) {
          const fadeIn = i === 0 ? 1 : clamp01((t - (i - 0.15)) / 0.2);
          const fadeOut = i === last ? 0 : clamp01((t - (i + 0.5)) / 0.2);
          text.style.opacity = (fadeIn * (1 - fadeOut)).toFixed(3);
          text.style.transform = `translateY(${((1 - fadeIn) * 36 - fadeOut * 36).toFixed(1)}px)`;
        }
        if (bar) bar.style.transform = `scaleX(${clamp01(t - i).toFixed(3)})`;
      });
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section id="story" ref={sectionRef} className="relative h-[340svh]" aria-label="История">
      <div className="sticky top-0 isolate flex h-svh flex-col justify-end overflow-hidden">
        {CHAPTERS.map((chapter, i) => (
          <div
            key={chapter.n}
            ref={(el) => {
              imageRefs.current[i] = el;
            }}
            className="absolute inset-0 -z-20 will-change-transform"
            style={
              i === 0
                ? { transform: "scale(1.2)" }
                : { transform: "scale(1.2)", clipPath: "circle(0vmax at 50% 46%)" }
            }
          >
            <img
              src={chapter.img}
              alt={chapter.alt}
              loading="lazy"
              width={1152}
              height={1440}
              className="size-full object-cover"
            />
          </div>
        ))}
        <div className="bg-scrim-bottom absolute inset-0 -z-10" />
        <div className="bg-scrim-top absolute inset-x-0 top-0 -z-10 h-40" />

        <div className="mx-auto w-full max-w-7xl px-5 pb-10 sm:px-8 sm:pb-16">
          <p className="eyebrow text-primary">История · Три метра до поклёвки</p>
          <div className="mt-4 grid">
            {CHAPTERS.map((chapter, i) => (
              <div
                key={chapter.n}
                ref={(el) => {
                  textRefs.current[i] = el;
                }}
                className="col-start-1 row-start-1 self-end"
                style={{ opacity: i === 0 ? 1 : 0 }}
              >
                <div className="flex items-end gap-4">
                  <span className="font-display text-6xl font-medium leading-none text-foreground/25 sm:text-8xl">
                    {chapter.n}
                  </span>
                  <h3 className="font-display text-5xl font-medium uppercase leading-none sm:text-8xl">
                    {chapter.title}
                  </h3>
                </div>
                <p className="mt-5 max-w-lg text-base leading-relaxed text-foreground/85 sm:text-lg">
                  {chapter.text}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex gap-2" aria-hidden="true">
            {CHAPTERS.map((chapter, i) => (
              <span key={chapter.n} className="h-0.5 flex-1 overflow-hidden bg-foreground/20">
                <span
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  className="block size-full origin-left bg-primary"
                  style={{ transform: "scaleX(0)" }}
                />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
