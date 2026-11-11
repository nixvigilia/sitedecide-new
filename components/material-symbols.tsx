"use client";

import { useEffect, useState } from "react";

const ICON_NAMES = [
  "3d_rotation",
  "add",
  "admin_panel_settings",
  "apartment",
  "arrow_back",
  "arrow_downward",
  "arrow_forward",
  "arrow_upward",
  "bar_chart",
  "bookmark_add",
  "bookmarks",
  "check",
  "check_circle",
  "chevron_right",
  "close",
  "compare_arrows",
  "construction",
  "delete",
  "drag_indicator",
  "description",
  "directions_walk",
  "edit_location",
  "error",
  "expand_less",
  "expand_more",
  "fact_check",
  "flood",
  "forum",
  "groups",
  "help",
  "history",
  "insights",
  "location_on",
  "logout",
  "map",
  "menu",
  "menu_book",
  "monitoring",
  "person",
  "picture_as_pdf",
  "priority_high",
  "public",
  "query_stats",
  "quiz",
  "radar",
  "receipt_long",
  "schedule",
  "search",
  "shield",
  "space_dashboard",
  "store",
  "storefront",
  "thumb_down",
  "thumb_up",
  "touch_app",
  "travel_explore",
  "verified",
  "visibility",
  "visibility_off",
  "warning",
].join(",");

const HREF = `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&icon_names=${ICON_NAMES}&display=swap`;

export function MaterialSymbols() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = HREF;
    link.media = "print";
    link.onload = () => {
      link.media = "all";
      setReady(true);
    };
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, []);

  return ready ? null : (
    <noscript>
      <link href={HREF} rel="stylesheet" />
    </noscript>
  );
}
