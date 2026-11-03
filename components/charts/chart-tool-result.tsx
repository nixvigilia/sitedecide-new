"use client";

import { useEffect, useState } from "react";

import type { ChartSpec } from "@/lib/charts/schema";

type ChartViewComponent = typeof import("@/components/charts/chart-view").ChartView;

/** Loads ECharts only when a chart tool result is shown (never during SSR). */
export function ChartToolResult({ spec }: { spec: ChartSpec }) {
  const [ChartView, setChartView] = useState<ChartViewComponent | null>(null);

  useEffect(() => {
    let active = true;
    void import("@/components/charts/chart-view").then((module) => {
      if (active) setChartView(() => module.ChartView);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!ChartView) {
    return <div className="mt-2 h-56 animate-pulse rounded-md bg-white/60" aria-hidden />;
  }

  return <ChartView spec={spec} />;
}
