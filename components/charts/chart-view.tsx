"use client";

import { useEffect, useRef } from "react";
import {
  getInstanceByDom,
  init,
  use as registerEChartsComponents,
  type ECharts,
  type EChartsCoreOption,
} from "echarts/core";
import { BarChart, LineChart } from "echarts/charts";
import { GridComponent, LegendComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";

import type { ChartSpec } from "@/lib/charts/schema";

const SERIES_COLORS = ["#4b90b8", "#1e2b4d", "#5b8e7d", "#b9c5f0"];

let componentsRegistered = false;

function ensureComponentsRegistered() {
  if (componentsRegistered) return;
  registerEChartsComponents([
    BarChart,
    LineChart,
    GridComponent,
    LegendComponent,
    TooltipComponent,
    CanvasRenderer,
  ]);
  componentsRegistered = true;
}

export function ChartView({ spec }: { spec: ChartSpec }) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    ensureComponentsRegistered();
    const node = nodeRef.current;
    if (!node) return;

    const chart = getInstanceByDom(node) ?? init(node);
    chartRef.current = chart;
    chart.setOption(toOption(spec), true);

    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(node);

    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [spec]);

  return (
    <figure className="mt-2">
      <figcaption className="mb-1 font-semibold text-primary">{spec.title}</figcaption>
      <div className="h-56 w-full" ref={nodeRef} />
    </figure>
  );
}

function toOption(spec: ChartSpec): EChartsCoreOption {
  return {
    color: SERIES_COLORS,
    tooltip: {
      trigger: "axis",
      valueFormatter: (value: unknown) => formatValue(value, spec.unit),
    },
    legend: spec.series.length > 1 ? { bottom: 0, textStyle: { color: "#475569", fontSize: 11 } } : undefined,
    grid: {
      left: 8,
      right: 8,
      top: 12,
      bottom: spec.series.length > 1 ? 28 : 4,
      containLabel: true,
    },
    xAxis: {
      type: "category",
      data: spec.categories,
      axisLabel: { color: "#475569", fontSize: 11 },
      axisLine: { lineStyle: { color: "#c6c6cf" } },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#475569",
        fontSize: 11,
        formatter: (value: number) => formatValue(value, spec.unit),
      },
      splitLine: { lineStyle: { color: "#e6eeff" } },
    },
    series: spec.series.map((series) => ({
      name: series.name,
      type: spec.kind,
      data: series.values,
      barMaxWidth: 28,
      smooth: spec.kind === "line",
      symbolSize: 6,
    })),
  };
}

function formatValue(value: unknown, unit: string | undefined) {
  const number = typeof value === "number" ? value : Number(value);
  const text = Number.isFinite(number) ? number.toLocaleString() : String(value ?? "");
  return unit ? `${text} ${unit}` : text;
}
