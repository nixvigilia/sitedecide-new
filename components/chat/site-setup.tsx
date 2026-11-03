"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { searchPlaces } from "@/app/actions/map";
import { BUSINESS_CATEGORIES, type BusinessCategoryId } from "@/lib/map/categories";
import { listCountryOptions, normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";
import type { Coordinates } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

export type PlaceResult = Extract<
  Awaited<ReturnType<typeof searchPlaces>>,
  { ok: true }
>["places"][number];

export type SiteSetupProps = {
  country: IsoCountryCode | null;
  businessCategory: BusinessCategoryId | null;
  proximity: Coordinates;
  onCountryChange: (code: IsoCountryCode) => void;
  onBusinessCategoryChange: (id: BusinessCategoryId) => void;
  onPlace: (place: PlaceResult) => void;
  onOpenMap?: () => void;
  resultsPlacement?: "above" | "below";
  /** Numbered steps for the empty conversation. Compact fields for the map dialog. */
  variant?: "guided" | "compact";
  className?: string;
};

export function SiteSetup({
  country,
  businessCategory,
  proximity,
  onCountryChange,
  onBusinessCategoryChange,
  onPlace,
  onOpenMap,
  resultsPlacement = "above",
  variant = "compact",
  className,
}: SiteSetupProps) {
  const listId = useId();
  const countryOptions = useMemo(() => listCountryOptions(), []);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const searchIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function onQueryChange(value: string) {
    setQuery(value);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    const trimmed = value.trim();
    if (!country || trimmed.length < 2) {
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      setIsOpen(Boolean(country) && trimmed.length >= 2);
      return;
    }

    setIsSearching(true);
    setIsOpen(true);
    timerRef.current = window.setTimeout(() => {
      const requestId = ++searchIdRef.current;
      void searchPlaces({ query: trimmed, proximity, country: country ?? undefined })
        .then((response) => {
          if (searchIdRef.current !== requestId) return;
          if (!response.ok) {
            setResults([]);
            setSearchError(response.message);
            return;
          }
          setResults(response.places);
          setSearchError(null);
        })
        .catch(() => {
          if (searchIdRef.current !== requestId) return;
          setResults([]);
          setSearchError("Search failed. Try again.");
        })
        .finally(() => {
          if (searchIdRef.current === requestId) setIsSearching(false);
        });
    }, 300);
  }

  function choose(place: PlaceResult) {
    onPlace(place);
    setQuery("");
    setResults([]);
    setIsOpen(false);
  }

  const guided = variant === "guided";
  const listPlacement = guided ? "above" : resultsPlacement;
  const fieldClass = cn(
    "w-full rounded-lg border bg-white text-sm text-primary outline-none transition-colors focus:border-sky disabled:cursor-not-allowed disabled:bg-surface-container-low",
    guided ? "h-11 border-primary/12 px-3 shadow-level-1" : "h-10 border-primary/10 px-3",
  );

  const countryField = (
    <select
      className={fieldClass}
      id={`${listId}-country`}
      onChange={(event) => {
        const next = normalizeCountryCode(event.target.value);
        if (next) onCountryChange(next);
      }}
      required
      value={country ?? ""}
    >
      <option disabled value="">
        Select a country
      </option>
      {countryOptions.map((option) => (
        <option key={option.code} value={option.code}>
          {option.label}
        </option>
      ))}
    </select>
  );

  const businessField = (
    <select
      className={fieldClass}
      id={`${listId}-business`}
      onChange={(event) => {
        const next = BUSINESS_CATEGORIES.find((category) => category.id === event.target.value);
        if (next) onBusinessCategoryChange(next.id);
      }}
      required
      value={businessCategory ?? ""}
    >
      <option disabled value="">
        Choose a type
      </option>
      {BUSINESS_CATEGORIES.map((category) => (
        <option key={category.id} value={category.id}>
          {category.label}
        </option>
      ))}
    </select>
  );

  const locationField = (
    <div className="relative">
      {guided ? (
        <span className="material-symbols-outlined pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-outline">
          search
        </span>
      ) : null}
      <input
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={isOpen}
        autoComplete="off"
        className={cn(fieldClass, guided && "pl-10")}
        disabled={!country}
        id={`${listId}-search`}
        onChange={(event) => onQueryChange(event.target.value)}
        onFocus={() => {
          if (results.length > 0) setIsOpen(true);
        }}
        placeholder={country ? "Address or place name" : "Select a country first"}
        role="combobox"
        value={query}
      />
      {isOpen && country && query.trim().length >= 2 ? (
          <ul
            className={cn(
              "absolute z-20 max-h-64 w-full overflow-y-auto rounded-lg border border-primary/10 bg-white py-1 text-sm shadow-level-2",
              listPlacement === "above" ? "bottom-full mb-1" : "top-full mt-1",
            )}
            id={listId}
            role="listbox"
          >
            {isSearching && results.length === 0 ? (
              <li className="px-3 py-2 text-xs text-outline">Searching…</li>
            ) : null}
            {searchError ? <li className="px-3 py-2 text-xs text-on-error-container">{searchError}</li> : null}
            {!isSearching && !searchError && results.length === 0 ? (
              <li className="px-3 py-2 text-xs text-outline">No matching places.</li>
            ) : null}
            {results.map((place) => (
              <li aria-selected={false} key={`${place.latitude}-${place.longitude}-${place.name}`} role="option">
                <button
                  className="flex w-full flex-col px-3 py-2 text-left hover:bg-surface-container-low"
                  onClick={() => choose(place)}
                  onMouseDown={(event) => event.preventDefault()}
                  type="button"
                >
                  <span className="font-semibold text-primary">{place.name}</span>
                  {place.fullAddress ? (
                    <span className="truncate text-xs text-slate">{place.fullAddress}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
  );

  if (!guided) {
    return (
      <div className={cn("flex w-full flex-col gap-2", className)}>
        <label className="text-xs font-semibold text-slate" htmlFor={`${listId}-country`}>
          Country
        </label>
        {countryField}
        <label className="mt-1 text-xs font-semibold text-slate" htmlFor={`${listId}-business`}>
          What kind of business?
        </label>
        {businessField}
        <label className="mt-1 text-xs font-semibold text-slate" htmlFor={`${listId}-search`}>
          Where is the target location?
        </label>
        {locationField}
        {onOpenMap ? (
          <p className="text-xs text-outline">
            <button className="font-semibold text-primary hover:text-sky lg:hidden" onClick={onOpenMap} type="button">
              Show map
            </button>
          </p>
        ) : null}
      </div>
    );
  }

  const steps = [
    { done: Boolean(country), icon: "public", label: "Country", hint: "Search is limited to this country", field: countryField, htmlFor: `${listId}-country` },
    { done: Boolean(businessCategory), icon: "storefront", label: "Business", hint: "What you are thinking of opening", field: businessField, htmlFor: `${listId}-business` },
    { done: false, icon: "location_on", label: "Location", hint: country ? "Type a place, then pick a result" : "Set a country to search", field: locationField, htmlFor: `${listId}-search` },
  ];

  return (
    <div className={cn("flex w-full flex-col gap-3", className)}>
      {steps.map((step, index) => (
        <div
          className="rounded-xl border border-primary/8 bg-surface-container-low/60 p-3"
          key={step.label}
        >
          <div className="mb-2 flex items-center gap-2.5">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                step.done ? "bg-sky text-white" : "bg-white text-slate shadow-level-1",
              )}
            >
              {step.done ? (
                <span className="material-symbols-outlined text-[16px]">check</span>
              ) : (
                index + 1
              )}
            </span>
            <div className="min-w-0 text-left">
              <label className="block text-sm font-semibold text-primary" htmlFor={step.htmlFor}>
                {step.label}
              </label>
              <p className="text-xs text-slate">{step.hint}</p>
            </div>
            <span className="material-symbols-outlined ml-auto text-[18px] text-outline">{step.icon}</span>
          </div>
          {step.field}
        </div>
      ))}
      {onOpenMap ? (
        <button
          className="inline-flex items-center justify-center gap-1.5 self-center rounded-lg px-3 py-2 text-xs font-semibold text-primary hover:bg-surface-container-low lg:hidden"
          onClick={onOpenMap}
          type="button"
        >
          <span className="material-symbols-outlined text-[16px]">map</span>
          Or open the map and drag the site pin
        </button>
      ) : null}
    </div>
  );
}
