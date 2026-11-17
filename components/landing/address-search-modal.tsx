"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Script from "next/script";

import { describeDroppedPin, resolveSearchBoxSuggestion, suggestAddresses } from "@/app/actions/map";
import { AddressPinMap } from "@/components/landing/address-pin-map";
import { countryCenter } from "@/lib/map/country-centers";
import { normalizeCountryCode } from "@/lib/map/countries";
import { isGeocodedPlace, placeResultKey, type PlaceSearchHit } from "@/lib/map/place-search-hit";

export type AddressSelection = {
  name: string;
  fullAddress: string | null;
  latitude: number;
  longitude: number;
};

type TurnstileWidgetId = string;
type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback"?: () => void;
    },
  ) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function placeLabel(place: AddressSelection) {
  const address = place.fullAddress;
  if (address && place.name && address !== place.name && !address.toLowerCase().includes(place.name.toLowerCase())) {
    return `${place.name}, ${address}`;
  }
  return address ?? place.name;
}

type AddressSearchModalProps = {
  open: boolean;
  initialQuery: string;
  country?: string | null;
  onClose: () => void;
  onConfirm: (place: AddressSelection) => void;
};

export function AddressSearchModal({ open, initialQuery, country, onClose, onConfirm }: AddressSearchModalProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const searchIdRef = useRef(0);
  const pinIdRef = useRef(0);
  const mapboxSessionRef = useRef(crypto.randomUUID());
  const tokenRef = useRef<string | null>(null);
  const grantedRef = useRef(false);
  const widgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const challengeRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const initialQueryRef = useRef(initialQuery);
  onCloseRef.current = onClose;
  initialQueryRef.current = initialQuery;
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState<PlaceSearchHit[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "results" | "empty" | "error">("idle");
  const [draft, setDraft] = useState<AddressSelection | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [lookingUpPin, setLookingUpPin] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [challengeReady, setChallengeReady] = useState(!turnstileSiteKey);
  const countryCode = normalizeCountryCode(country);
  const focus = countryCode ? countryCenter(countryCode) : null;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      widgetIdRef.current = null;
      return;
    }
    mapboxSessionRef.current = crypto.randomUUID();
    setQuery(initialQueryRef.current);
    setSuggestions([]);
    setStatus("idle");
    setDraft(null);
    setShowMap(false);
    setLookingUpPin(false);
    setNotice(null);
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, [open]);

  useEffect(() => {
    if (open) renderChallenge();
  }, [open]);

  function renderChallenge() {
    if (!turnstileSiteKey || !challengeRef.current || widgetIdRef.current !== null || !window.turnstile) return;
    widgetIdRef.current = window.turnstile.render(challengeRef.current, {
      sitekey: turnstileSiteKey,
      action: "address_search",
      callback: (token) => {
        tokenRef.current = token;
        setChallengeReady(true);
      },
      "error-callback": () => {
        tokenRef.current = null;
        setChallengeReady(false);
      },
    });
  }

  function consumeChallengeToken() {
    if (!turnstileSiteKey || grantedRef.current) return undefined;
    const token = tokenRef.current ?? undefined;
    tokenRef.current = null;
    if (widgetIdRef.current !== null) window.turnstile?.reset(widgetIdRef.current);
    setChallengeReady(false);
    return token;
  }

  function search(value: string) {
    setQuery(value);
    setDraft(null);
    setShowMap(false);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    const trimmed = value.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setStatus("idle");
      setNotice(null);
      return;
    }
    if (turnstileSiteKey && !grantedRef.current && !tokenRef.current) {
      setSuggestions([]);
      setStatus("error");
      setNotice("Confirm you are not a robot, then search again.");
      return;
    }

    setSuggestions([]);
    setStatus("loading");
    setNotice(null);
    timerRef.current = window.setTimeout(() => {
      const requestId = ++searchIdRef.current;
      void suggestAddresses(
        trimmed,
        country ?? undefined,
        consumeChallengeToken(),
        mapboxSessionRef.current,
      )
        .then((response) => {
          if (searchIdRef.current !== requestId) return;
          if (!response.ok) {
            setSuggestions([]);
            setNotice(response.message);
            setStatus("error");
            if (response.reason !== "rate_limited" && response.reason !== "challenge") setShowMap(true);
            return;
          }
          setSuggestions(response.places);
          grantedRef.current = true;
          const found = response.places.length > 0;
          setStatus(found ? "results" : "empty");
          if (!found) setShowMap(true);
        })
        .catch(() => {
          if (searchIdRef.current !== requestId) return;
          setSuggestions([]);
          setNotice("Search failed. Try again in a moment.");
          setStatus("error");
          setShowMap(true);
        });
    }, 700);
  }

  function applyResolved(place: AddressSelection) {
    setDraft(place);
    setQuery(placeLabel(place));
    setSuggestions([]);
    setStatus("idle");
    setShowMap(true);
    mapboxSessionRef.current = crypto.randomUUID();
  }

  function chooseSuggestion(hit: PlaceSearchHit) {
    if (isGeocodedPlace(hit)) {
      applyResolved({
        name: hit.name,
        fullAddress: hit.fullAddress,
        latitude: hit.latitude,
        longitude: hit.longitude,
      });
      return;
    }

    setSuggestions([]);
    setStatus("loading");
    setNotice(null);
    void resolveSearchBoxSuggestion(
      hit.mapboxId,
      hit.sessionToken,
      hit.name,
      consumeChallengeToken(),
    ).then((response) => {
      if (!response.ok) {
        setNotice(response.message);
        setStatus("error");
        return;
      }
      grantedRef.current = true;
      applyResolved({
        name: response.place.name,
        fullAddress: response.place.fullAddress,
        latitude: response.place.latitude,
        longitude: response.place.longitude,
      });
    });
  }

  function pinOnMap(latitude: number, longitude: number) {
    const typed = query.trim();
    setSuggestions([]);
    setStatus("idle");
    setDraft({
      name: typed || "Pinned location",
      fullAddress: typed || null,
      latitude,
      longitude,
    });
    setShowMap(true);
    setLookingUpPin(true);
    const requestId = ++pinIdRef.current;
    void describeDroppedPin({ latitude, longitude }, consumeChallengeToken())
      .then((response) => {
        if (pinIdRef.current !== requestId) return;
        if (!response.ok) return;
        const label = response.place.fullAddress ?? response.place.name;
        setDraft({
          name: response.place.name,
          fullAddress: label === "Pinned location" && typed ? typed : label,
          latitude: response.place.latitude,
          longitude: response.place.longitude,
        });
        if (label && label !== "Pinned location") setQuery(label);
        else if (!typed) setQuery("Pinned location");
      })
      .finally(() => {
        if (pinIdRef.current === requestId) setLookingUpPin(false);
      });
  }

  if (!open || !mounted) return null;

  const label = draft ? (draft.fullAddress ?? draft.name) : null;

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#020617]/70 p-3 sm:items-center sm:p-6">
      <button aria-label="Close address search" className="absolute inset-0 cursor-default" onClick={onClose} type="button" />
      <div
        aria-labelledby={titleId}
        aria-modal="true"
        className="relative flex max-h-[min(92vh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-[1.75rem] border border-[#475569] bg-[#0f172a] text-[#f8fafc] shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#334155] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-[18px] leading-6 font-bold" id={titleId}>
              Find the address
            </h2>
            <p className="mt-1 text-[13px] leading-[18px] text-[#94a3b8]">
              Search for the street address. If it does not come up, pin it on the map.
            </p>
          </div>
          <button
            aria-label="Close"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#94a3b8] hover:bg-[#1e293b] hover:text-white"
            onClick={onClose}
            type="button"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <label className="text-[11px] leading-[14px] font-bold tracking-[0.12em] text-[#94a3b8] uppercase" htmlFor="address-modal-query">
            Address
          </label>
          {turnstileSiteKey ? (
            <>
              <Script
                onReady={renderChallenge}
                src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                strategy="afterInteractive"
              />
              <div className="mt-3" ref={challengeRef} />
            </>
          ) : null}
          <span className="mt-2 flex h-14 items-center gap-2 rounded-2xl border border-[#475569] bg-[#1e293b] px-4 focus-within:border-[#3b66f5]">
            <span className="material-symbols-outlined text-[20px] text-[#3b66f5]">search</span>
            <input
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-[#f8fafc] outline-none placeholder:text-[#94a3b8]"
              id="address-modal-query"
              onChange={(event) => search(event.target.value)}
              placeholder="123 Main Street, London"
              ref={inputRef}
              value={query}
            />
          </span>

          {status === "loading" ? <p className="mt-3 text-[13px] text-[#94a3b8]">Searching…</p> : null}
          {status === "error" || status === "empty" ? (
            <p className="mt-3 text-[13px] leading-[18px] text-[#cbd5e1]">
              {notice ?? "Search for the street address. If it does not come up, pin it on the map."}
            </p>
          ) : null}

          {suggestions.length > 0 ? (
            <ul className="mt-3 max-h-48 overflow-y-auto rounded-2xl border border-[#475569] bg-[#1e293b]">
              {suggestions.map((suggestion, index) => (
                <li className="border-b border-[#334155] last:border-b-0" key={placeResultKey(suggestion, index)}>
                  <button
                    className="w-full px-4 py-3 text-left hover:bg-[#334155]"
                    onClick={() => chooseSuggestion(suggestion)}
                    type="button"
                  >
                    <span className="block text-[14px] leading-[20px] text-[#f8fafc]">{suggestion.name}</span>
                    {isGeocodedPlace(suggestion) &&
                    suggestion.fullAddress &&
                    suggestion.fullAddress !== suggestion.name ? (
                      <span className="mt-0.5 block text-[12px] leading-[16px] text-[#94a3b8]">
                        {suggestion.fullAddress}
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {!showMap && status !== "loading" ? (
            <button
              className="mt-3 text-[13px] font-semibold text-[#3b66f5] hover:underline"
              onClick={() => setShowMap(true)}
              type="button"
            >
              Can&apos;t find it? Pin it on the map
            </button>
          ) : null}

          {showMap ? (
            <div className="mt-4">
              <AddressPinMap
                focusLatitude={focus?.latitude ?? null}
                focusLongitude={focus?.longitude ?? null}
                latitude={draft?.latitude ?? null}
                locateUser={!countryCode}
                longitude={draft?.longitude ?? null}
                onPin={pinOnMap}
              />
              <p className="mt-2 text-[12px] leading-[18px] text-[#94a3b8]">
                {lookingUpPin
                  ? "Looking up the address at that pin…"
                  : "Click the map, or drag the pin, to set the location."}
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#334155] px-5 py-4 sm:px-6">
          <button className="rounded-full px-4 py-2 text-[13px] font-semibold text-[#cbd5e1] hover:text-white" onClick={onClose} type="button">
            Cancel
          </button>
          <button
            className="rounded-full bg-[#3b66f5] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#254be3] disabled:cursor-not-allowed disabled:bg-[#334155] disabled:text-[#94a3b8]"
            disabled={!draft || lookingUpPin}
            onClick={() => {
              if (draft) onConfirm(draft);
            }}
            type="button"
          >
            {lookingUpPin ? "Looking up…" : label ? "Use this location" : "Choose a location"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
