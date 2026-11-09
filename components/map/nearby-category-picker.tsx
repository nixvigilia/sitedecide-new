"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { searchBusinessCategories, type BusinessCategoryId } from "@/lib/map/categories";
import { cn } from "@/lib/utils";

export function NearbyCategoryPicker({
  busy,
  disabled = false,
  status,
  onSelect,
}: {
  busy: boolean;
  disabled?: boolean;
  status: string | null;
  onSelect: (categoryId: BusinessCategoryId) => void;
}) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => searchBusinessCategories(query, 8), [query]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    return () => document.removeEventListener("mousedown", closeOnOutside);
  }, [open]);

  return (
    <div
      className="relative z-20 rounded-lg border border-primary/10 bg-white/95 p-2 shadow-level-1 backdrop-blur"
      ref={rootRef}
    >
      <label className="px-0.5 text-[11px] font-semibold text-primary" htmlFor={`${listId}-input`}>
        Nearby establishments
      </label>
      <div className="relative mt-1">
        <input
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open}
          autoComplete="off"
          className="w-full rounded-md border border-primary/15 bg-white px-2 py-1 text-[11px] text-primary outline-none placeholder:text-outline focus:border-primary disabled:opacity-60"
          disabled={busy || disabled}
          id={`${listId}-input`}
          onChange={(event) => {
            if (disabled) return;
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          placeholder="Café, bank, school…"
          role="combobox"
          value={query}
        />
        {open && results.length > 0 ? (
          <ul
            className="sample-questions-scroll absolute top-full right-0 left-0 z-20 mt-1 max-h-48 overflow-y-scroll overscroll-contain rounded-md border border-primary/10 bg-white py-1 pr-1 shadow-level-2"
            id={listId}
            role="listbox"
          >
            {results.map((category) => (
              <li key={category.id}>
                <button
                  className={cn(
                    "w-full px-2 py-1 text-left text-[11px] text-primary hover:bg-surface-container-low",
                    busy && "pointer-events-none opacity-60",
                  )}
                  disabled={disabled}
                  onClick={() => {
                    if (disabled) return;
                    setQuery("");
                    setOpen(false);
                    onSelect(category.id);
                  }}
                  role="option"
                  type="button"
                >
                  {category.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {busy || status ? (
        <p className="mt-1 px-0.5 text-[10px] text-outline">{busy ? "Searching…" : status}</p>
      ) : null}
    </div>
  );
}
