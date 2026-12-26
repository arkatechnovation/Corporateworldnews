"use client";

import { useEffect, useRef } from "react";
import { createChart, ColorType, AreaSeries } from "lightweight-charts";
import type { SparklinePoint } from "@/lib/types";

export function LightweightMarketChart({
  points,
  isUp,
  height = 120,
}: {
  points: SparklinePoint[];
  isUp: boolean;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !points.length) return;

    const lineColor = isUp ? "#24805a" : "#c14e4e";
    const topColor = isUp ? "rgba(36, 128, 90, 0.25)" : "rgba(193, 78, 78, 0.25)";
    const bottomColor = isUp ? "rgba(36, 128, 90, 0.0)" : "rgba(193, 78, 78, 0.0)";

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "#ffffff" },
        textColor: "#747474",
        fontSize: 10,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: "#f0efeb" },
      },
      rightPriceScale: {
        borderVisible: false,
      },
      timeScale: {
        borderVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      autoSize: true,
      handleScale: false,
      handleScroll: false,
    });

    const series = chart.addSeries(AreaSeries, {
      lineColor,
      topColor,
      bottomColor,
      lineWidth: 2,
    });

    series.setData(points);
    chart.timeScale().fitContent();

    return () => {
      chart.remove();
    };
  }, [points, isUp, height]);

  return <div ref={ref} style={{ width: "100%", height }} />;
}
