"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  findBusinessCategory,
  searchBusinessCategories,
  type BusinessCategoryId,
} from "@/lib/map/categories";
import { cn } from "@/lib/utils";

type BusinessCategoryFieldProps = {
  value: BusinessCategoryId | null;
  onChange: (id: BusinessCategoryId) => void;
  inputClassName: string;
  inputId: string;
  listPlacement?: "above" | "below";
  guided?: boolean;
};

export function BusinessCategoryField({
  value,
  onChange,
  inputClassName,
  inputId,
  listPlacement = "below",
  guided = false,
}: BusinessCategoryFieldProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const blurTimerRef = useRef<number | null>(null);

  const selected = useMemo(() => findBusinessCategory(value), [value]);

  useEffect(() => {
    if (selected && !isOpen) setQuery(selected.label);
  }, [selected, isOpen]);

  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
    };
  }, []);

  const results = useMemo(() => searchBusinessCategories(query), [query]);

  function choose(id: BusinessCategoryId) {
    onChange(id);
    const next = findBusinessCategory(id);
    setQuery(next?.label ?? id);
    setIsOpen(false);
  }

  function onQueryChange(next: string) {
    setQuery(next);
    setIsOpen(true);
    if (value && selected && next !== selected.label) {
      // Typing after a selection starts a new search; parent clears on next choose only.
    }
  }

  return (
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
        className={cn(inputClassName, guided && "pl-10")}
        id={inputId}
        onBlur={() => {
          blurTimerRef.current = window.setTimeout(() => {
            setIsOpen(false);
            if (selected) setQuery(selected.label);
          }, 150);
        }}
        onChange={(event) => onQueryChange(event.target.value)}
        onFocus={() => {
          if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
          setIsOpen(true);
          if (selected && query === selected.label) setQuery("");
        }}
        placeholder="Search business type (e.g. café, pharmacy, gym)"
        role="combobox"
        value={query}
      />
      {isOpen ? (
        <ul
          className={cn(
            "absolute z-20 max-h-64 w-full overflow-y-auto rounded-lg border border-primary/10 bg-white py-1 text-sm shadow-level-2",
            listPlacement === "above" ? "bottom-full mb-1" : "top-full mt-1",
          )}
          id={listId}
          role="listbox"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-xs text-outline">No matching business types.</li>
          ) : null}
          {results.map((category) => (
            <li
              aria-selected={category.id === value}
              key={category.id}
              role="option"
            >
              <button
                className={cn(
                  "flex w-full flex-col px-3 py-2 text-left hover:bg-surface-container-low",
                  category.id === value && "bg-surface-container-low",
                )}
                onClick={() => choose(category.id)}
                onMouseDown={(event) => event.preventDefault()}
                type="button"
              >
                <span className="font-semibold text-primary">{category.label}</span>
                <span className="truncate text-xs text-slate">{category.id}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
