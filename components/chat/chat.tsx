"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Composer } from "@/components/chat/composer";
import { EmptyState } from "@/components/chat/empty-state";
import { SiteSetup, type PlaceResult } from "@/components/chat/site-setup";
import { Messages } from "@/components/chat/messages";
import { notifyChatsChanged } from "@/components/dashboard/chat-events";
import { MapPanel } from "@/components/map/map-panel";
import { saveChatMapSession } from "@/app/actions/chat";
import { setUserSearchCountry } from "@/app/actions/profile";
import type { SiteDecideUIMessage } from "@/lib/ai/types";
import { latestAssessment } from "@/lib/assessment/from-messages";
import type { OperatingModel } from "@/lib/assessment/operating-model";
import type { BusinessCategoryId } from "@/lib/map/categories";
import { findBusinessCategory } from "@/lib/map/categories";
import type { IsoCountryCode } from "@/lib/map/countries";
import { latestMapView } from "@/lib/map/from-messages";
import { overlayOnLockedSite, placeSite, STARTER_MAP_VIEW, type MapView } from "@/lib/map/schema";
import { cn, withArticle } from "@/lib/utils";

function setupDetail(
  siteLabel: string | null,
  country: string | null,
  businessCategory: BusinessCategoryId | null,
) {
  const business = findBusinessCategory(businessCategory);
  if (siteLabel && country && business) {
    return `${siteLabel} is locked for ${withArticle(business.label.toLowerCase())}. Ask about reach, competitors, or whether it fits.`;
  }
  const missing: string[] = [];
  if (!country) missing.push("a country");
  if (!business) missing.push("a business type");
  if (!siteLabel) missing.push("a location");
  if (missing.length === 3) {
    return "Set the country, business type, and location, then click Continue to lock the site on the map.";
  }
  return `Add ${missing.join(" and ")}, then click Continue.`;
}

type ChatProps = {
  /** Null for a new conversation; the id is created on the first send. */
  chatId: string | null;
  initialMessages: SiteDecideUIMessage[];
  initialVotes?: Record<string, boolean>;
  initialSearchCountry?: IsoCountryCode | null;
  initialMapView?: MapView | null;
  initialBusinessCategory?: BusinessCategoryId | null;
  initialOperatingModel?: OperatingModel | null;
  initialAddress?: string;
};

const transport = new DefaultChatTransport<SiteDecideUIMessage>({
  api: "/api/chat",
  prepareSendMessagesRequest: ({ messages, body }) => ({
    body: {
      id: body?.chatId,
      message: messages.at(-1),
      mapView: body?.mapView ?? null,
      businessCategory: body?.businessCategory ?? null,
      operatingModel: body?.operatingModel ?? null,
    },
  }),
});

export function Chat({
  chatId,
  initialMessages,
  initialVotes = {},
  initialSearchCountry = null,
  initialMapView = null,
  initialBusinessCategory = null,
  initialOperatingModel = null,
  initialAddress = "",
}: ChatProps) {
  const [persistedChatId, setPersistedChatId] = useState(chatId);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const persistedChatIdRef = useRef(persistedChatId);
  persistedChatIdRef.current = persistedChatId;

  const { messages, sendMessage, status, stop, error, clearError } =
    useChat<SiteDecideUIMessage>({
      messages: initialMessages,
      transport,
      generateId: () => crypto.randomUUID(),
      experimental_throttle: 50,
      onFinish: () => {
        notifyChatsChanged();
        // The title is generated after the first response; pick it up too.
        if (!chatId) setTimeout(notifyChatsChanged, 4_000);
      },
    });

  const toolView = useMemo(() => {
    const view = latestMapView(messages);
    return view;
  }, [messages]);
  const toolKey = toolView ? JSON.stringify(toolView) : null;
  const [localView, setLocalView] = useState<MapView | null>(() => initialMapView ?? toolView ?? null);
  const seenToolKey = useRef(toolKey);
  if (seenToolKey.current !== toolKey) {
    seenToolKey.current = toolKey;
    setLocalView((current) => {
      const locked = current ?? initialMapView;
      if (!toolView) return locked ?? current;
      if (!locked?.markers.some((marker) => marker.kind === "site")) {
        return toolView;
      }
      return overlayOnLockedSite(locked, toolView);
    });
  }
  const isBusy = status === "submitted" || status === "streaming";

  const siteLabel = localView?.markers.find((marker) => marker.kind === "site")?.label ?? null;
  const [searchCountry, setSearchCountry] = useState<IsoCountryCode | null>(initialSearchCountry);
  const [businessCategory, setBusinessCategory] = useState<BusinessCategoryId | null>(
    initialBusinessCategory,
  );
  const [operatingModel, setOperatingModel] = useState<OperatingModel | null>(initialOperatingModel);
  const initialSiteLocked = Boolean(
    initialMapView?.markers.some((marker) => marker.kind === "site"),
  );
  const [setupComplete, setSetupComplete] = useState(
    () => initialMessages.length > 0 || initialSiteLocked,
  );
  const [draftPlace, setDraftPlace] = useState<PlaceResult | null>(null);
  const [mapFocusGeneration, setMapFocusGeneration] = useState(0);
  const businessCategoryRef = useRef(businessCategory);
  businessCategoryRef.current = businessCategory;
  const operatingModelRef = useRef(operatingModel);
  operatingModelRef.current = operatingModel;
  const savedToolKey = useRef<string | null>(null);
  useEffect(() => {
    if (savedToolKey.current === null) {
      savedToolKey.current = toolKey;
      return;
    }
    if (savedToolKey.current === toolKey) return;
    savedToolKey.current = toolKey;
    const id = persistedChatIdRef.current;
    if (!id || !localView) return;
    void saveChatMapSession({
      chatId: id,
      mapView: localView,
      businessCategory: businessCategoryRef.current,
      operatingModel: operatingModelRef.current,
    }).then((result) => {
      if (!result.ok) toast.error("Couldn't save the map.");
    });
  }, [toolKey, localView]);
  const chatReady =
    setupComplete && Boolean(siteLabel && searchCountry && businessCategory && (operatingModel || initialSiteLocked));
  const chatStarted = messages.length > 0;
  const hasAssessment = Boolean(latestAssessment(messages));
  const showSetup = messages.length === 0 && !setupComplete;
  const mapView = localView ?? STARTER_MAP_VIEW;

  function handleCountry(code: IsoCountryCode) {
    setSearchCountry(code);
    void setUserSearchCountry(code)
      .then(() => toast.success("Country updated."))
      .catch(() => toast.error("Couldn't update the country."));
  }

  function persistMapSession(
    nextView: MapView | null,
    nextBusiness: BusinessCategoryId | null,
    nextModel: OperatingModel | null = operatingModelRef.current,
  ) {
    const id = persistedChatId;
    if (!id) return;
    void saveChatMapSession({
      chatId: id,
      mapView: nextView,
      businessCategory: nextBusiness,
      operatingModel: nextModel,
    })
      .then((result) => {
        if (!result.ok) toast.error("Couldn't save the site.");
      })
      .catch(() => toast.error("Couldn't save the site."));
  }

  function lockPlace(place: { latitude: number; longitude: number; name: string; fullAddress: string | null }) {
    const nextView = placeSite(
      mapView,
      { latitude: place.latitude, longitude: place.longitude },
      place.fullAddress ?? place.name,
      false,
    );
    setLocalView(nextView);
    persistMapSession(nextView, businessCategory);
    toast.success("Location saved.");
  }

  function handleProceedSetup() {
    if (!draftPlace || !searchCountry || !businessCategory || !operatingModel) return;
    lockPlace(draftPlace);
    setSetupComplete(true);
    setMapFocusGeneration((value) => value + 1);
  }

  function handleBusinessCategory(id: BusinessCategoryId) {
    setBusinessCategory(id);
    persistMapSession(localView, id);
    toast.success("Business type updated.");
  }

  function handleSend(text: string) {
    if (!chatReady) return;
    let id = persistedChatId;
    if (!id) {
      id = crypto.randomUUID();
      setPersistedChatId(id);
      window.history.replaceState(null, "", `/dashboard/chat/${id}`);
    }
    clearError();
    setIsMapOpen(false);
    void sendMessage(
      { text },
      { body: { chatId: id, mapView: localView, businessCategory, operatingModel } },
    );
  }

  function showOnMap(view: MapView) {
    setLocalView((current) => {
      const next = !current?.markers.some((marker) => marker.kind === "site")
        ? view
        : overlayOnLockedSite(current, view);
      persistMapSession(next, businessCategory);
      return next;
    });
    setIsMapOpen(true);
  }

  const handleMapViewChange = useCallback((nextView: MapView) => {
    setLocalView(nextView);
    const id = persistedChatIdRef.current;
    if (!id) return;
    void saveChatMapSession({
      chatId: id,
      mapView: nextView,
      businessCategory: businessCategoryRef.current,
      operatingModel: operatingModelRef.current,
    })
      .then((result) => {
        if (!result.ok) toast.error("Couldn't save the map.");
      })
      .catch(() => toast.error("Couldn't save the map."));
  }, []);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[1.75rem] bg-white shadow-[0_10px_35px_rgba(0,0,0,0.04)] lg:flex-row lg:gap-2.5 lg:overflow-visible lg:rounded-none lg:bg-transparent lg:shadow-none">
      <div className="shrink-0 border-b border-[#e2e8f0] p-2 lg:hidden">
        <div className="grid grid-cols-2 rounded-full bg-[#f1f5f9] p-1" role="tablist">
          <button
            aria-selected={!isMapOpen}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] leading-[18px] font-semibold",
              !isMapOpen ? "bg-white text-[#0f172a] shadow-[0_4px_12px_rgba(15,23,42,0.08)]" : "text-[#64748b]",
            )}
            onClick={() => setIsMapOpen(false)}
            role="tab"
            type="button"
          >
            <span className="material-symbols-outlined text-[16px]">forum</span>
            Chat
          </button>
          <button
            aria-selected={isMapOpen}
            className={cn(
              "inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-[13px] leading-[18px] font-semibold",
              isMapOpen ? "bg-white text-[#0f172a] shadow-[0_4px_12px_rgba(15,23,42,0.08)]" : "text-[#64748b]",
            )}
            onClick={() => setIsMapOpen(true)}
            role="tab"
            type="button"
          >
            <span className="material-symbols-outlined text-[16px]">map</span>
            Map
          </button>
        </div>
      </div>

      <section
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:rounded-[1.75rem] lg:bg-white lg:shadow-[0_10px_35px_rgba(0,0,0,0.04)]",
          isMapOpen && "max-lg:hidden",
        )}
      >
        {messages.length === 0 ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <EmptyState
              businessCategory={businessCategory}
              detail={setupDetail(siteLabel, searchCountry, businessCategory)}
              onPick={handleSend}
              ready={chatReady}
              setup={
                showSetup ? (
                  <SiteSetup
                    businessCategory={businessCategory}
                    country={searchCountry}
                    onOperatingModelChange={setOperatingModel}
                    operatingModel={operatingModel}
                    onBusinessCategoryChange={handleBusinessCategory}
                    onCountryChange={handleCountry}
                    onOpenMap={() => setIsMapOpen(true)}
                    onPlace={lockPlace}
                    onPlaceSelect={setDraftPlace}
                    onProceed={handleProceedSetup}
                    proximity={mapView.center}
                    resultsPlacement="below"
                    initialQuery={initialAddress}
                    selectedPlace={draftPlace}
                    variant="guided"
                  />
                ) : null
              }
            />
          </div>
        ) : (
          <Messages
            chatId={persistedChatId}
            messages={messages}
            onShowMap={showOnMap}
            status={status}
            votes={initialVotes}
          />
        )}

        <div className="mx-auto w-full max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4">
          {error ? (
            <div className="mb-2 flex items-center justify-between gap-3 rounded-lg border border-error/20 bg-error-container/50 px-3 py-2 text-xs text-on-error-container">
              <span>Something went wrong. Please try again.</span>
              <button className="font-semibold" onClick={clearError} type="button">
                Dismiss
              </button>
            </div>
          ) : null}
          {showSetup ? null : (
            <>
              {chatStarted ? (
                <div className="mb-2 flex justify-end">
                  <button
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#0f172a] px-4 text-[12px] leading-[18px] font-semibold text-white hover:bg-black disabled:pointer-events-none disabled:opacity-60"
                    disabled={!chatReady || isBusy}
                    onClick={() =>
                      handleSend(
                        hasAssessment
                          ? "Review the site assessment already in this conversation and what it means for this business, then save this analysis."
                          : "Gather the location evidence for this locked site, explain whether it fits the business, then save this analysis. Do not save the chat unless it is about this site.",
                      )
                    }
                    type="button"
                  >
                    <span className="material-symbols-outlined text-[16px]">bookmark_add</span>
                    Save this analysis
                  </button>
                </div>
              ) : null}
              <Composer
                enabled={chatReady}
                isBusy={isBusy}
                onSend={handleSend}
                onStop={stop}
                placeholder={chatReady ? `Ask about ${siteLabel}` : "Set a site to start chatting"}
              />
              <p className="mt-2 px-2 text-[11px] leading-[14px] text-[#64748b]">
                AI can make mistakes. Verify important details on the ground.
              </p>
            </>
          )}
        </div>
      </section>

      <MapPanel
        askEnabled={chatReady && !isBusy}
        businessCategory={businessCategory}
        editsLocked={isBusy}
        isOpen={isMapOpen}
        onOperatingModelChange={(model) => {
          setOperatingModel(model);
          persistMapSession(localView, businessCategory, model);
        }}
        operatingModel={operatingModel}
        onAsk={chatReady ? handleSend : undefined}
        mapInstanceKey={`${persistedChatId ?? chatId ?? "draft"}-${mapFocusGeneration}`}
        onBusinessCategoryChange={handleBusinessCategory}
        onClose={() => setIsMapOpen(false)}
        onPlace={lockPlace}
        onSearchCountryChange={handleCountry}
        onViewChange={setupComplete ? handleMapViewChange : undefined}
        searchCountry={searchCountry}
        view={mapView}
      />
    </div>
  );
}
