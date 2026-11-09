"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function LandingMotion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!root.querySelector("[data-reveal='scroll']")) return;

    let revert = () => {};
    let cancelled = false;

    void (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (cancelled || !rootRef.current) return;

      const scrollItems = gsap.utils.toArray<HTMLElement>("[data-reveal='scroll']", rootRef.current);
      if (scrollItems.length === 0) return;

      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.set(scrollItems, { y: 28, autoAlpha: 0 });
        ScrollTrigger.batch(scrollItems, {
          start: "top 88%",
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              y: 0,
              autoAlpha: 1,
              duration: 0.65,
              ease: "power2.out",
              stagger: 0.08,
              overwrite: true,
            });
          },
        });
      }, rootRef.current);
      revert = () => context.revert();
    })();

    return () => {
      cancelled = true;
      revert();
    };
  }, []);

  return <div ref={rootRef}>{children}</div>;
}
