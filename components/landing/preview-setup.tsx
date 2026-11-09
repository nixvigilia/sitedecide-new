"use client";

import Link from "next/link";
import { useState } from "react";

import { PreviewPinMap } from "@/components/landing/preview-pin-map";
import { findBusinessCategory, searchBusinessCategories, type BusinessCategoryId } from "@/lib/map/categories";

export type PreviewPlace = {
  name: string;
  fullAddress: string | null;
  latitude: number;
  longitude: number;
};

export function PreviewSetup({
  places,
  initialCategory = null,
}: {
  places: PreviewPlace[];
  initialCategory?: BusinessCategoryId | null;
}) {
  const [selected, setSelected] = useState(0);
  const [categoryId, setCategoryId] = useState<BusinessCategoryId | null>(initialCategory);
  const [query, setQuery] = useState("");
  const place = places[selected] ?? places[0];
  const label = place.fullAddress ?? place.name;
  const category = findBusinessCategory(categoryId);
  const matches = searchBusinessCategories(query, 1000);
  const next = `/dashboard/chat?address=${encodeURIComponent(label)}${
    category ? `&category=${encodeURIComponent(category.id)}` : ""
  }`;
  const signupHref = `/signup?next=${encodeURIComponent(next)}&address=${encodeURIComponent(label)}${
    category ? `&category=${encodeURIComponent(category.label)}` : ""
  }`;

  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-2">
      <div className="overflow-hidden rounded-[2rem] bg-[#e8edf2]">
        <PreviewPinMap key={`${place.latitude}-${place.longitude}`} label={label} latitude={place.latitude} longitude={place.longitude} />
      </div>
      <div className="flex flex-col gap-4 rounded-[2rem] bg-[#1e293b] p-6">
        {places.length > 1 ? (
          <div className="flex flex-col gap-2">
            <p className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#94a3b8] uppercase">
              Matching places
            </p>
            <ul className="flex max-h-36 flex-col gap-1 overflow-y-auto">
              {places.map((item, index) => (
                <li key={`${item.latitude}-${item.longitude}-${item.name}`}>
                  <button
                    className={`w-full rounded-2xl px-3 py-2 text-left text-[13px] leading-[18px] ${
                      index === selected ? "bg-[#3b66f5] text-white" : "bg-[#334155] text-[#f8fafc]"
                    }`}
                    onClick={() => setSelected(index)}
                    type="button"
                  >
                    {item.fullAddress ?? item.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-[14px] leading-[22px] text-[#cbd5e1]">{label}</p>
        )}

        <div className="flex flex-col gap-2">
          <label className="text-[11px] leading-[14px] font-bold tracking-[0.14em] text-[#94a3b8] uppercase" htmlFor="preview-category">
            Business category
          </label>
          <input
            className="h-12 rounded-2xl border border-[#475569] bg-[#0f172a] px-4 text-[15px] text-[#f8fafc] outline-none placeholder:text-[#94a3b8] focus:border-[#3b66f5]"
            id="preview-category"
            onChange={(event) => {
              setQuery(event.target.value);
              setCategoryId(null);
            }}
            placeholder="Search categories"
            value={category && !query ? category.label : query}
          />
          <ul className="max-h-72 overflow-y-auto rounded-2xl bg-[#0f172a]">
            {matches.map((item) => (
              <li key={item.id}>
                <button
                  className={`w-full px-4 py-2 text-left text-[14px] leading-[22px] hover:bg-[#334155] ${
                    item.id === categoryId ? "text-[#3b66f5]" : "text-[#f8fafc]"
                  }`}
                  onClick={() => {
                    setCategoryId(item.id);
                    setQuery("");
                  }}
                  type="button"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {category ? (
          <Link
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#3b66f5] px-6 py-3 text-[15px] font-semibold text-white hover:bg-[#254be3]"
            href={signupHref}
          >
            Create an account
            <span className="material-symbols-outlined text-[20px]">arrow_forward</span>
          </Link>
        ) : (
          <p className="text-[13px] leading-[18px] text-[#94a3b8]">Choose a category to continue.</p>
        )}
      </div>
    </div>
  );
}
