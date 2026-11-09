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
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-[#020617] to-transparent sm:w-24" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#020617] to-transparent sm:w-24" />
      <div className="flex w-max motion-safe:animate-[category-marquee_36s_linear_infinite] hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]">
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
