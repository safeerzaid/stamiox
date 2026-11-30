'use client';

import React from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

/**
 * Charts for the dashboard. Every chart shows ONE series in the brand blue — comparisons are
 * made with metric toggles or side-by-side small charts rather than many colours, so nothing
 * relies on telling hues apart. Loaded lazily (next/dynamic) by the pages that use them.
 */

const BRAND = '#2557d6';
const GRID = '#eceef5';
const AXIS = '#9aa1bb';

function TipBox({ active, payload, label, unit }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-[#0b1433] text-white px-3 py-2 shadow-lg text-xs">
      <div className="text-white/60 mb-0.5">{label}</div>
      <div className="font-bold text-sm tabular-nums">
        {new Intl.NumberFormat('en').format(payload[0].value)} <span className="font-medium text-white/70">{unit}</span>
      </div>
    </div>
  );
}

export function TrendArea({ data, dataKey, unit, height = 260 }: { data: any[]; dataKey: string; unit: string; height?: number }) {
  const id = `g-${dataKey}`;
  return (
    <div style={{ height }} role="img" aria-label={`${unit} over time`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND} stopOpacity={0.22} />
              <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<TipBox unit={unit} />} cursor={{ stroke: '#c9d3f5', strokeWidth: 1.5 }} />
          <Area type="monotone" dataKey={dataKey} stroke={BRAND} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', fill: BRAND }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendBars({ data, dataKey, unit, height = 220 }: { data: any[]; dataKey: string; unit: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={`${unit} per period`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={20} />
          <YAxis allowDecimals={false} tick={{ fill: AXIS, fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
          <Tooltip content={<TipBox unit={unit} />} cursor={{ fill: '#f1f4fc' }} />
          <Bar dataKey={dataKey} fill={BRAND} radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
