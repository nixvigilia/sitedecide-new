"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { resolveSearchBoxSuggestion, searchPlaces } from "@/app/actions/map";
import { BusinessCategoryField } from "@/components/chat/business-category-field";
import {
  PROMOTION_OPTIONS,
  PURCHASE_OPTIONS,
  type OperatingModel,
  type PromotionChannel,
  type PurchaseChannel,
} from "@/lib/assessment/operating-model";
import type { BusinessCategoryId } from "@/lib/map/categories";
import { listCountryOptions, normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";
import { isGeocodedPlace, placeResultKey, type PlaceSearchHit } from "@/lib/map/place-search-hit";
import type { Coordinates } from "@/lib/map/schema";
import { cn } from "@/lib/utils";

import type { GeocodeResult } from "@/lib/mapbox/search";

export type PlaceResult = GeocodeResult;

export type SiteSetupProps = {
  country: IsoCountryCode | null;
  businessCategory: BusinessCategoryId | null;
  operatingModel?: OperatingModel | null;
  onOperatingModelChange?: (model: OperatingModel) => void;
  proximity: Coordinates;
  onCountryChange: (code: IsoCountryCode) => void;
  onBusinessCategoryChange: (id: BusinessCategoryId) => void;
  /** Compact map dialog: locks the site immediately. */
  onPlace: (place: PlaceResult) => void;
  /** Guided empty-state flow: chosen place before Continue. */
  selectedPlace?: PlaceResult | null;
  onPlaceSelect?: (place: PlaceResult | null) => void;
  onProceed?: () => void;
  onOpenMap?: () => void;
  resultsPlacement?: "above" | "below";
  /** Numbered steps for the empty conversation. Compact fields for the map dialog. */
  variant?: "guided" | "compact";
  className?: string;
  /** Address carried from the public sample page. */
  initialQuery?: string;
};

export function SiteSetup({
  country,
  businessCategory,
  operatingModel = null,
  onOperatingModelChange,
  proximity,
  onCountryChange,
  onBusinessCategoryChange,
  onPlace,
  selectedPlace = null,
  onPlaceSelect,
  onProceed,
  onOpenMap,
  resultsPlacement = "above",
  variant = "compact",
  className,
  initialQuery = "",
}: SiteSetupProps) {
  const listId = useId();
  const countryOptions = useMemo(() => listCountryOptions(), []);
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<PlaceSearchHit[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matchKind, setMatchKind] = useState<"search" | "address" | null>(null);
  const timerRef = useRef<number | null>(null);
  const searchIdRef = useRef(0);
  const mapboxSessionRef = useRef(crypto.randomUUID());
  const [resolvingPlace, setResolvingPlace] = useState(false);
  const guided = variant === "guided";

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  function onQueryChange(value: string) {
    if (guided && selectedPlace) {
      const label = selectedPlace.fullAddress ?? selectedPlace.name;
      if (value !== label) onPlaceSelect?.(null);
    }
    setQuery(value);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    const trimmed = value.trim();
    if (!country || trimmed.length < 3) {
      setResults([]);
      setMatchKind(null);
      setIsSearching(false);
      setSearchError(null);
      setIsOpen(Boolean(country) && trimmed.length >= 3);
      return;
    }

    setIsSearching(true);
    setIsOpen(true);
    timerRef.current = window.setTimeout(() => {
      const requestId = ++searchIdRef.current;
      void searchPlaces({
        query: trimmed,
        proximity,
        country: country ?? undefined,
        sessionToken: mapboxSessionRef.current,
      })
        .then((response) => {
          if (searchIdRef.current !== requestId) return;
          if (!response.ok) {
            setResults([]);
            setMatchKind(null);
            setSearchError(response.message);
            return;
          }
          setResults(response.places);
          setMatchKind(response.source);
          setSearchError(null);
        })
        .catch(() => {
          if (searchIdRef.current !== requestId) return;
          setResults([]);
          setMatchKind(null);
          setSearchError("Search failed. Try again.");
        })
        .finally(() => {
          if (searchIdRef.current === requestId) setIsSearching(false);
        });
    }, 550);
  }

  function commitPlace(place: PlaceResult) {
    if (guided && onPlaceSelect) {
      onPlaceSelect(place);
      setQuery(place.fullAddress ?? place.name);
    } else {
      onPlace(place);
      setQuery("");
    }
    setResults([]);
    setIsOpen(false);
    mapboxSessionRef.current = crypto.randomUUID();
  }

  function choose(hit: PlaceSearchHit) {
    if (isGeocodedPlace(hit)) {
      commitPlace(hit);
      return;
    }

    setResolvingPlace(true);
    setSearchError(null);
    void resolveSearchBoxSuggestion(hit.mapboxId, hit.sessionToken, hit.name).then((response) => {
      setResolvingPlace(false);
      if (!response.ok) {
        setSearchError(response.message);
        return;
      }
      commitPlace(response.place);
    });
  }

  useEffect(() => {
    if (!guided || !selectedPlace) return;
    setQuery(selectedPlace.fullAddress ?? selectedPlace.name);
  }, [guided, selectedPlace]);

  const listPlacement = guided ? "above" : resultsPlacement;
  const fieldClass = cn(
    "w-full rounded-lg border bg-white text-sm text-primary outline-none transition-colors focus:border-sky disabled:cursor-not-allowed disabled:bg-surface-container-low",
    guided ? "h-12 rounded-2xl border-[#e2e8f0] px-3 shadow-none" : "h-10 border-primary/10 px-3",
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
    <BusinessCategoryField
      guided={guided}
      inputClassName={fieldClass}
      inputId={`${listId}-business`}
      listPlacement={listPlacement}
      onChange={onBusinessCategoryChange}
      value={businessCategory}
    />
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
      {isOpen && country && query.trim().length >= 3 ? (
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
            {resolvingPlace ? <li className="px-3 py-2 text-xs text-outline">Loading place…</li> : null}
            {searchError ? <li className="px-3 py-2 text-xs text-on-error-container">{searchError}</li> : null}
            {!isSearching && !searchError && results.length === 0 ? (
              <li className="px-3 py-2 text-xs leading-relaxed text-outline">
                Can&apos;t find the location you&apos;re looking for? Try a street address, neighborhood, city, postal code, or coordinates.
              </li>
            ) : null}
            {results.length > 0 && matchKind === "address" ? (
              <li className="px-3 py-1.5 text-[11px] leading-relaxed text-slate">
                Place search had no match. These are address matches — pick one to confirm.
              </li>
            ) : null}
            {results.map((place, index) => (
              <li aria-selected={false} key={placeResultKey(place, index)} role="option">
                <button
                  className="flex w-full flex-col px-3 py-2 text-left hover:bg-surface-container-low"
                  disabled={resolvingPlace}
                  onClick={() => choose(place)}
                  onMouseDown={(event) => event.preventDefault()}
                  type="button"
                >
                  <span className="font-semibold text-primary">{place.name}</span>
                  {isGeocodedPlace(place) && place.fullAddress ? (
                    <span className="truncate text-xs text-slate">{place.fullAddress}</span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
  );

  function choosePurchase(purchase: PurchaseChannel) {
    const promotion = operatingModel?.promotion;
    if (promotion) onOperatingModelChange?.({ purchase, promotion });
    else onOperatingModelChange?.({ purchase, promotion: "undecided" });
  }

  const modelFields = onOperatingModelChange ? (
    <div className="flex flex-col gap-2">
      <select
        className={fieldClass}
        id={`${listId}-purchase`}
        onChange={(event) => choosePurchase(event.target.value as PurchaseChannel)}
        value={operatingModel?.purchase ?? ""}
      >
        <option disabled value="">
          How will customers purchase?
        </option>
        {PURCHASE_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <select
        className={fieldClass}
        disabled={!operatingModel}
        id={`${listId}-promotion`}
        onChange={(event) =>
          operatingModel
            ? onOperatingModelChange?.({
                purchase: operatingModel.purchase,
                promotion: event.target.value as PromotionChannel,
              })
            : undefined
        }
        value={operatingModel?.promotion ?? ""}
      >
        <option disabled value="">
          How will you attract customers?
        </option>
        {PROMOTION_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  ) : null;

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
        {modelFields ? (
          <>
            <p className="mt-1 text-xs font-semibold text-slate">How will the business serve customers?</p>
            {modelFields}
          </>
        ) : null}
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
    { done: Boolean(country), icon: "public", label: "Country", hint: "Where the business will operate", field: countryField, htmlFor: `${listId}-country` },
    {
      done: Boolean(businessCategory),
      icon: "storefront",
      label: "Business",
      hint: "What you are thinking of opening",
      field: businessField,
      htmlFor: `${listId}-business`,
    },
    {
      done: Boolean(selectedPlace),
      icon: "location_on",
      label: "Location",
      hint: country ? "Type a place, then pick a result" : "Choose a country first",
      field: locationField,
      htmlFor: `${listId}-search`,
    },
    {
      done: Boolean(operatingModel),
      icon: "store",
      label: "Customers",
      hint: "How people will buy, and how you plan to be found",
      field: modelFields,
      htmlFor: `${listId}-purchase`,
    },
  ];

  const canProceed = Boolean(country && businessCategory && selectedPlace && operatingModel);

  return (
    <div className={cn("flex w-full flex-col gap-3", className)}>
      {steps.map((step, index) => (
        <div
          className="rounded-[1.5rem] bg-white p-4 shadow-[0_10px_35px_rgba(0,0,0,0.04)]"
          key={step.label}
        >
          <div className="mb-2 flex items-center gap-2.5">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
                step.done ? "bg-[#3b66f5] text-white" : "bg-[#e8eeff] text-[#1d3bbd]",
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
      <button
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#3b66f5] text-[14px] leading-[22px] font-semibold text-white shadow-[0_10px_30px_rgba(59,102,245,0.28)] transition-colors hover:bg-[#254be3] disabled:cursor-not-allowed disabled:bg-[#cbd5e1] disabled:text-white disabled:shadow-none"
        disabled={!canProceed}
        onClick={() => onProceed?.()}
        type="button"
      >
        Continue
        <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
      </button>
      {onOpenMap ? (
        <p className="text-center text-xs text-outline lg:hidden">
          After you continue, use the Map tab to inspect the pin.
        </p>
      ) : null}
    </div>
  );
}
