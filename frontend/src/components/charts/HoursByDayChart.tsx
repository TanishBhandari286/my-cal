"use client";

import { useMemo } from "react";
import { Chart } from "@tanstack/react-charts";
import { defineChart, barY } from "@tanstack/charts";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";

const C = {
  indigo: "#6366f1",
};

export default function HoursByDayChart({ data }: { data: number[] }) {
  const todayDow = new Date().getDay();
  const adjustedDow = todayDow === 0 ? 6 : todayDow - 1;
  const chartData = useMemo(() => data.map((hours, i) => ({
    day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
    hours,
    isToday: i === adjustedDow,
  })), [data, adjustedDow]);

  const definition = useMemo(() => defineChart({
    marks: [
      barY(chartData, {
        x: "day",
        y: "hours",
        fill: ({ datum }: any) => datum.original.isToday ? C.indigo : "#1e1e22",
        radius: 6,
      }),
    ],
    x: { scale: () => scaleBand<string>().padding(0.3) },
    y: { scale: scaleLinear, nice: true, grid: true },
  }), [chartData]);

  return <Chart definition={definition} height={200} ariaLabel="Hours by day of week" />;
}
