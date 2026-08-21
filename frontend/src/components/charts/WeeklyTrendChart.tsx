"use client";

import { useMemo } from "react";
import { Chart } from "@tanstack/react-charts";
import { defineChart, areaY } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";

const C = {
  purple: "#a78bfa",
  indigo: "#6366f1",
};

export default function WeeklyTrendChart({ data, avg }: { data: number[]; avg: number }) {
  const chartData = useMemo(() => data.map((hours, i) => ({ week: `W${i + 1}`, hours })), [data]);

  const definition = useMemo(() => defineChart({
    marks: [
      areaY(chartData, {
        x: "week",
        y: "hours",
        fill: C.purple,
        stroke: C.purple,
        fillOpacity: 0.15,
        strokeWidth: 2,
      }),
    ],
    x: { scale: () => scaleBand<string>().padding(0.15) },
    y: { scale: scaleLinear, nice: true, grid: true },
  }), [chartData]);

  return (
    <div style={{ width: "100%", marginBottom: 16 }}>
      <Chart definition={definition} height={180} ariaLabel="Weekly productivity trend" />
    </div>
  );
}
