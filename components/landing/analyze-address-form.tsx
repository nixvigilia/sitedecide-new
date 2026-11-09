"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { AddressSelection } from "@/components/landing/address-search-modal";

const AddressSearchModal = dynamic(
  () => import("@/components/landing/address-search-modal").then((mod) => mod.AddressSearchModal),
  { ssr: false },
);

function placeLabel(place: AddressSelection) {
  const address = place.fullAddress;
  if (address && place.name && address !== place.name && !address.toLowerCase().includes(place.name.toLowerCase())) {
    return `${place.name}, ${address}`;
  }
  return address ?? place.name;
}
import { findBusinessCategory, searchBusinessCategories, type BusinessCategoryId } from "@/lib/map/categories";
import { listCountryOptions, normalizeCountryCode, type IsoCountryCode } from "@/lib/map/countries";
import { cleanPreviewAddress } from "@/lib/preview-address";

const layers = ["Competitors", "Travel time", "Population data"] as const;
const countryToastId = "select-country-first";

export function AnalyzeAddressForm() {
  const router = useRouter();
  const addressButtonRef = useRef<HTMLButtonElement>(null);
  const [addressOpen, setAddressOpen] = useState(false);
  const [picked, setPicked] = useState<AddressSelection | null>(null);
  const [categoryId, setCategoryId] = useState<BusinessCategoryId | null>(null);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [country, setCountry] = useState<IsoCountryCode | null>(null);
  const [countryOpen, setCountryOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState("");
  const countryRootRef = useRef<HTMLDivElement>(null);
  const countryOptions = useMemo(() => listCountryOptions(), []);
  const countryMatches = useMemo(() => {
    const query = countryQuery.trim().toLowerCase();
    if (!query) return countryOptions;
    return countryOptions.filter((option) => option.label.toLowerCase().includes(query) || option.code.toLowerCase().includes(query));
  }, [countryOptions, countryQuery]);
  const countryLabel = countryOptions.find((option) => option.code === country)?.label ?? "";

  useEffect(() => {
    if (!countryOpen) return;
    function onPointerDown(event: PointerEvent) {
      if (!countryRootRef.current?.contains(event.target as Node)) setCountryOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCountryOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [countryOpen]);

  const category = findBusinessCategory(categoryId);
  const matches = useMemo(() => searchBusinessCategories(categoryQuery, 8), [categoryQuery]);
  const addressLabel = picked ? placeLabel(picked) : "";

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = cleanPreviewAddress(addressLabel);
    if (!country) return;
    if (!picked || !cleaned) {
      setAddressOpen(true);
      return;
    }
    if (!category) return;
    const params = new URLSearchParams({
      address: cleaned,
      category: category.id,
      country: country,
      lat: String(picked.latitude),
      lng: String(picked.longitude),
    });
    router.push(`/preview?${params.toString()}`);
  }

  return (
    <form className="flex w-full max-w-5xl flex-col items-stretch gap-4 text-left" onSubmit={onSubmit}>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto] lg:items-end">
        <div className="relative flex flex-col gap-2" ref={countryRootRef}>
          <label className="text-[11px] leading-[14px] font-bold tracking-[0.12em] text-[#94a3b8] uppercase" htmlFor="analyze-country">
            Country
          </label>
          <span className="flex h-14 items-center gap-2 rounded-2xl border border-[#475569] bg-[#1e293b] px-4 focus-within:border-white">
            <span className="material-symbols-outlined text-[20px] text-[#cbd5e1]">public</span>
            <input
              aria-autocomplete="list"
              aria-controls="analyze-country-list"
              aria-expanded={countryOpen}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#f8fafc] outline-none placeholder:text-[#94a3b8]"
              id="analyze-country"
              onChange={(event) => {
                setCountryQuery(event.target.value);
                setCountry(null);
                setPicked(null);
                setCountryOpen(true);
              }}
              onFocus={() => setCountryOpen(true)}
              placeholder="Select a country"
              role="combobox"
              value={countryOpen || !countryLabel ? countryQuery : countryLabel}
            />
          </span>
          {countryOpen ? (
            <ul
              className="sample-questions-scroll absolute top-full z-20 mt-2 max-h-64 w-full overflow-y-scroll overscroll-contain rounded-2xl border border-[#475569] bg-[#1e293b] py-1 shadow-[0_16px_40px_rgba(0,0,0,0.35)]"
              id="analyze-country-list"
              role="listbox"
            >
              {countryMatches.length === 0 ? (
                <li className="px-4 py-2 text-[14px] text-[#94a3b8]">No countries match</li>
              ) : (
                countryMatches.map((option) => (
                  <li key={option.code}>
                    <button
                      className="w-full px-4 py-2 text-left text-[14px] text-[#f8fafc] hover:bg-[#334155]"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        const next = normalizeCountryCode(option.code);
                        setCountry(next);
                        setCountryQuery("");
                        setPicked(null);
                        setCountryOpen(false);
                        if (next) toast.dismiss(countryToastId);
                      }}
                      role="option"
                      type="button"
                    >
                      {option.label}
                    </button>
                  </li>
                ))
              )}
            </ul>
          ) : null}
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-[11px] leading-[14px] font-bold tracking-[0.12em] text-[#94a3b8] uppercase" id="analyze-address-label">
            Address
          </span>
          <button
            aria-haspopup="dialog"
            aria-labelledby="analyze-address-label"
            className="flex h-14 items-center gap-2 rounded-2xl border border-[#475569] bg-[#1e293b] px-4 text-left hover:border-[#3b66f5]"
            onClick={() => {
              if (!country) {
                toast.error("Select country first", { id: countryToastId });
                document.getElementById("analyze-country")?.focus();
                return;
              }
              setAddressOpen(true);
            }}
            ref={addressButtonRef}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px] text-[#3b66f5]">location_on</span>
            <span className={`min-w-0 flex-1 truncate text-[15px] ${addressLabel ? "text-[#f8fafc]" : "text-[#94a3b8]"}`}>
              {addressLabel || "Search or pin an address"}
            </span>
          </button>
          {addressOpen ? (
            <AddressSearchModal
              country={country}
              initialQuery={addressLabel}
              onClose={() => {
                setAddressOpen(false);
                addressButtonRef.current?.focus();
              }}
              onConfirm={(place) => {
                setPicked(place);
                setAddressOpen(false);
                addressButtonRef.current?.focus();
              }}
              open
            />
          ) : null}
        </div>

        <div className="relative flex flex-col gap-2">
          <label className="text-[11px] leading-[14px] font-bold tracking-[0.12em] text-[#94a3b8] uppercase" htmlFor="analyze-category">
            Business
          </label>
          <span className="flex h-14 items-center gap-2 rounded-2xl border border-[#475569] bg-[#1e293b] px-4 focus-within:border-[#3b66f5]">
            <span className="material-symbols-outlined text-[20px] text-[#3b66f5]">storefront</span>
            <input
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#f8fafc] outline-none placeholder:text-[#94a3b8]"
              id="analyze-category"
              onChange={(event) => {
                setCategoryQuery(event.target.value);
                setCategoryId(null);
                setCategoryOpen(true);
              }}
              onFocus={() => setCategoryOpen(true)}
              placeholder="Specialty coffee"
              required
              value={category && !categoryQuery ? category.label : categoryQuery}
            />
          </span>
          {categoryOpen ? (
            <ul className="absolute top-full z-20 mt-2 max-h-64 w-full overflow-y-auto rounded-2xl border border-[#475569] bg-[#1e293b] py-1 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
              {matches.map((item) => (
                <li key={item.id}>
                  <button
                    className="w-full px-4 py-2 text-left text-[14px] text-[#f8fafc] hover:bg-[#334155]"
                    onMouseDown={(event) => {
                      event.preventDefault();
                      setCategoryId(item.id);
                      setCategoryQuery("");
                      setCategoryOpen(false);
                    }}
                    type="button"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <button
          className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#3b66f5] px-6 text-[15px] font-semibold text-white shadow-[0_10px_30px_rgba(59,102,245,0.35)] hover:bg-[#254be3]"
          type="submit"
        >
          <span className="material-symbols-outlined text-[20px]">query_stats</span>
          Analyze
        </button>
      </div>

      <p className="flex flex-wrap items-center gap-2 text-[13px] leading-[18px] text-[#94a3b8]">
        <span className="font-semibold tracking-[0.08em] uppercase">Included</span>
        {layers.map((layer) => (
          <span className="rounded-full bg-[#1e293b] px-3 py-1 text-[#cbd5e1]" key={layer}>
            {layer}
          </span>
        ))}
      </p>
    </form>
  );
}
