"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Metrics } from "@/lib/commerce/metrics";
import { money } from "@/lib/commerce/offers";

type Point = { name: string; value: number };
const forest = "#263D32";

function Chart({ title, points, trend, financial }: { title: string; points: Point[]; trend?: boolean; financial?: boolean }) {
  const labelValue = (value: number) => financial ? money(value) : value.toLocaleString("en-IN");
  const tooltip = <Tooltip formatter={(value) => labelValue(Number(value))} />;
  return <section className="min-w-0 space-y-3 rounded-2xl border border-border bg-card p-4 sm:p-5">
    <h3 className="text-xl">{title}</h3>
    {points.length ? <>
      <div className="h-64 min-w-0" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          {trend ? <LineChart data={points} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
            <CartesianGrid strokeDasharray="3 4" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} width={38} tick={{ fontSize: 11 }} />{tooltip}
            <Line dataKey="value" name="Registrations" stroke={forest} strokeWidth={2} isAnimationActive={false} />
          </LineChart> : <BarChart layout="vertical" data={points} margin={{ top: 5, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 4" horizontal={false} /><XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} tickFormatter={labelValue} />
            <YAxis type="category" dataKey="name" width={114} tick={{ fontSize: 11 }} />{tooltip}
            <Bar dataKey="value" name={financial ? "Simulated" : "Count"} fill={financial ? "#A5573A" : forest} radius={[0, 5, 5, 0]} isAnimationActive={false} />
          </BarChart>}
        </ResponsiveContainer>
      </div>
      <details className="text-sm text-muted"><summary className="cursor-pointer font-semibold text-primary">View chart values</summary>
        <dl className="mt-2 space-y-1">{points.map(({ name, value }) => <div key={name} className="flex justify-between gap-3"><dt>{name}</dt><dd>{labelValue(value)}</dd></div>)}</dl>
      </details>
    </> : <p className="text-sm text-muted">No activity to chart yet.</p>}
  </section>;
}

export function BusinessCharts({ data, revenue, streams }: { data: Metrics; revenue: Point[]; streams: Point[] }) {
  return <section className="space-y-3" aria-labelledby="charts">
    <h2 id="charts" className="text-3xl">Acquisition and engagement</h2>
    <div className="grid gap-4 lg:grid-cols-2">
      <Chart title="User acquisition · last eight weeks" points={data.acquisition} trend />
      <Chart title="Queue distribution by city" points={data.cities.slice(0, 8)} />
      <Chart title="Table engagement" points={[{ name: "Assigned seats", value: data.seats }, { name: "Participating seats", value: data.participated }]} />
      <Chart title="Member conversion funnel" points={data.funnel} />
      <Chart title="Simulated sales, discounts and fees" points={revenue} financial />
      <Chart title="Simulated platform revenue by stream" points={streams} financial />
    </div>
    {data.cities.length > 8 && <details className="rounded-xl border border-border bg-card p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Queue counts by city</summary>
      <dl className="mt-2 space-y-1">{data.cities.map(({ name, value }) => <div key={name} className="flex justify-between gap-3"><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </details>}
  </section>;
}
