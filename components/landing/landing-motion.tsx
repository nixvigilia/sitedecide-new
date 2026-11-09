"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function LandingMotion({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const loadItems = gsap.utils.toArray<HTMLElement>("[data-reveal='load']", root);
    const scrollItems = gsap.utils.toArray<HTMLElement>("[data-reveal='scroll']", root);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set([...loadItems, ...scrollItems], { clearProps: "opacity,visibility,transform" });
      return;
    }

    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      gsap.set(loadItems, { y: 22, autoAlpha: 0 });
      gsap.set(scrollItems, { y: 28, autoAlpha: 0 });

      gsap.to(loadItems, {
        y: 0,
        autoAlpha: 1,
        duration: 0.7,
        ease: "power2.out",
        stagger: 0.08,
        delay: 0.04,
      });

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
    }, root);

    return () => context.revert();
  }, []);

  return <div ref={rootRef}>{children}</div>;
}
