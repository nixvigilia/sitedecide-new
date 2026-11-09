"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

const categories = [
  "Café",
  "Restaurant",
  "Pharmacy",
  "Gym",
  "Convenience",
  "Laundry",
  "Retail",
  "Hotel",
  "Bakery",
  "Clinic",
  "Salon",
  "Bar",
  "Grocery",
  "School",
  "Bank",
  "Hardware",
  "Pet shop",
  "Coworking",
  "Bookstore",
  "Dentist",
] as const;

export function CategoryMarquee() {
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const tween = gsap.to(track, {
      xPercent: -50,
      duration: 36,
      ease: "none",
      repeat: -1,
    });

    const pause = () => tween.pause();
    const play = () => tween.play();
    track.addEventListener("mouseenter", pause);
    track.addEventListener("mouseleave", play);
    track.addEventListener("focusin", pause);
    track.addEventListener("focusout", play);

    return () => {
      track.removeEventListener("mouseenter", pause);
      track.removeEventListener("mouseleave", play);
      track.removeEventListener("focusin", pause);
      track.removeEventListener("focusout", play);
      tween.kill();
    };
  }, []);

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#020617] to-transparent sm:w-24" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#020617] to-transparent sm:w-24" />
      <div className="flex w-max" ref={trackRef}>
        {[0, 1].map((copy) => (
          <div aria-hidden={copy === 1} className="flex shrink-0" key={copy}>
            {categories.map((label) => (
              <span className="px-8 text-[20px] leading-7 font-semibold tracking-tight whitespace-nowrap text-[#f8fafc]/80" key={`${copy}-${label}`}>
                {label}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
