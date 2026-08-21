"use client";

import { useMemo } from "react";
import { Chart } from "@tanstack/react-charts";
import { defineChart, barY } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";

const COLORS = ["#6366f1", "#a78bfa", "#22d3ee", "#34d399", "#fb923c", "#f472b6"];

export default function EventsByMonthChart({ data }: { data: Record<string, number> }) {
  const chartData = useMemo(() => Object.entries(data).map(([month, count], i) => ({
    month, count, fill: COLORS[i % COLORS.length],
  })), [data]);

  const definition = useMemo(() => defineChart({
    marks: [
      barY(chartData, {
        x: "month",
        y: "count",
        fill: ({ datum }: any) => datum.original.fill,
        radius: 6,
      }),
    ],
    x: { scale: () => scaleBand<string>().padding(0.3) },
    y: { scale: scaleLinear, nice: true, grid: true },
  }), [chartData]);

  return <Chart definition={definition} height={200} ariaLabel="Events per month" />;
}
