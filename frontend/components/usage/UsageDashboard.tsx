'use client';

import { useState, useEffect, useCallback } from 'react';
import type { UsageMetrics } from '@/lib/types';
import { getUsage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Alert';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { cn, formatCurrency, formatNumber } from '@/lib/utils';

interface ChartPeriod {
  period: string;
  queries: number;
  tokens: number;
}

const MOCK_CHART_DATA: ChartPeriod[] = [
  { period: '2024-07', queries: 120, tokens: 45000 },
  { period: '2024-08', queries: 185, tokens: 72000 },
  { period: '2024-09', queries: 210, tokens: 81000 },
  { period: '2024-10', queries: 165, tokens: 63000 },
  { period: '2024-11', queries: 240, tokens: 95000 },
  { period: '2024-12', queries: 310, tokens: 118000 },
];

type PeriodFilter = 'current' | 'last3' | 'last6';

const periodOptions: { value: PeriodFilter; label: string }[] = [
  { value: 'current', label: 'Current Month' },
  { value: 'last3', label: 'Last 3 Months' },
  { value: 'last6', label: 'Last 6 Months' },
];

function ChatIcon(): JSX.Element {
  return (
    <svg
      className="h-6 w-6"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
      />
    </svg>
  );
}

function HashIcon(): JSX.Element {
  return (
    <svg
      className="h-6 w-6"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.25 8.25h15m-16.5 7.5h15m-1.8-13.5l-3.9 19.5m-2.1-19.5l-3.9 19.5"
      />
    </svg>
  );
}

function DollarIcon(): JSX.Element {
  return (
    <svg
      className="h-6 w-6"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function TrendUpIcon(): JSX.Element {
  return (
    <svg
      className="h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941"
      />
    </svg>
  );
}

function formatPeriodLabel(period: string): string {
  const parts = period.split('-');
  if (parts.length !== 2) return period;
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const monthIndex = parseInt(parts[1], 10) - 1;
  if (monthIndex < 0 || monthIndex > 11) return period;
  return `${monthNames[monthIndex]} ${parts[0].slice(2)}`;
}

function UsageBarChart({ data }: { data: ChartPeriod[] }): JSX.Element {
  const maxQueries = Math.max(...data.map((d) => d.queries), 1);
  const chartHeight = 160;
  const barWidth = 40;
  const gap = 16;
  const totalWidth = data.length * (barWidth + gap) - gap;
  const ySteps = 4;

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${totalWidth + 60} ${chartHeight + 40}`}
        className="h-[200px] w-full min-w-[400px]"
        role="img"
        aria-label="Usage bar chart showing queries over the last 6 periods"
      >
        {/* Y-axis labels */}
        {Array.from({ length: ySteps + 1 }).map((_, i) => {
          const value = Math.round((maxQueries / ySteps) * (ySteps - i));
          const y = (chartHeight / ySteps) * i + 10;
          return (
            <g key={i}>
              <text
                x="45"
                y={y + 4}
                textAnchor="end"
                className="fill-neutral-400 text-[10px]"
              >
                {value}
              </text>
              <line
                x1="50"
                y1={y}
                x2={totalWidth + 60}
                y2={y}
                className="stroke-neutral-200"
                strokeWidth={1}
                strokeDasharray="4 2"
              />
            </g>
          );
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const barHeight = (d.queries / maxQueries) * chartHeight;
          const x = 55 + i * (barWidth + gap);
          const y = chartHeight - barHeight + 10;

          return (
            <g key={d.period}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                rx={4}
                className="fill-primary-500 transition-opacity duration-150 hover:opacity-80"
              />
              <text
                x={x + barWidth / 2}
                y={chartHeight + 26}
                textAnchor="middle"
                className="fill-neutral-500 text-[10px]"
              >
                {formatPeriodLabel(d.period)}
              </text>
              <text
                x={x + barWidth / 2}
                y={y - 6}
                textAnchor="middle"
                className="fill-neutral-600 text-[10px] font-medium"
              >
                {d.queries}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function SkeletonCards(): JSX.Element {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-xl border border-gray-200 bg-white p-6 shadow-card"
        >
          <div className="mb-4 h-6 w-6 rounded bg-neutral-200" />
          <div className="mb-2 h-4 w-24 rounded bg-neutral-200" />
          <div className="h-8 w-32 rounded bg-neutral-200" />
        </div>
      ))}
    </div>
  );
}

function SkeletonChart(): JSX.Element {
  return (
    <div className="animate-pulse rounded-xl border border-gray-200 bg-white p-6 shadow-card">
      <div className="mb-4 h-5 w-40 rounded bg-neutral-200" />
      <div className="h-[200px] w-full rounded bg-neutral-200" />
    </div>
  );
}

export function UsageDashboard(): JSX.Element {
  const { user } = useAuth();
  const [usage, setUsage] = useState<UsageMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>('current');

  const fetchUsage = useCallback(async () => {
    if (!user?.workspace_id) return;

    setLoading(true);
    setError(null);

    try {
      const data = await getUsage(user.workspace_id);
      setUsage(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to load usage data';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [user?.workspace_id]);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const filteredChartData = (() => {
    switch (period) {
      case 'current':
        return MOCK_CHART_DATA.slice(-1);
      case 'last3':
        return MOCK_CHART_DATA.slice(-3);
      case 'last6':
        return MOCK_CHART_DATA;
    }
  })();

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Usage</h1>
        </div>
        <SkeletonCards />
        <SkeletonChart />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Usage</h1>
        </div>
        <Alert variant="error">
          <div className="flex items-center justify-between gap-4">
            <span>{error}</span>
            <Button variant="secondary" size="sm" onClick={fetchUsage}>
              Retry
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  if (!usage || (usage.query_count === 0 && usage.token_count === 0)) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Usage</h1>
        </div>
        <EmptyState
          icon={
            <svg
              className="mx-auto h-12 w-12"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
              />
            </svg>
          }
          title="No usage data yet"
          description="Start querying your documents to see usage analytics here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Usage</h1>
        <div>
          <label htmlFor="period-select" className="sr-only">
            Select period
          </label>
          <select
            id="period-select"
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
            className={cn(
              'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700',
              'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/40',
              'transition-colors duration-150'
            )}
          >
            {periodOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Query Count */}
        <Card hoverable>
          <div className="flex items-start justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-primary-500">
                  <ChatIcon />
                </span>
                <span className="text-sm font-medium text-gray-500">
                  Query Count
                </span>
              </div>
              <p className="text-3xl font-bold text-gray-900">
                {formatNumber(usage.query_count)}
              </p>
            </div>
            <div
              className="flex items-center gap-1 rounded-full bg-success-50 px-2 py-1 text-xs font-medium text-success-700"
              role="status"
            >
              <TrendUpIcon />
              <span>+12%</span>
            </div>
          </div>
        </Card>

        {/* Token Count */}
        <Card hoverable>
          <div className="flex items-start justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-secondary-500">
                  <HashIcon />
                </span>
                <span className="text-sm font-medium text-gray-500">
                  Token Count
                </span>
              </div>
              <p className="text-3xl font-bold text-gray-900">
                {formatNumber(usage.token_count)}
              </p>
            </div>
          </div>
        </Card>

        {/* Estimated Cost */}
        <Card hoverable>
          <div className="flex items-start justify-between">
            <div>
              <div className="mb-1 flex items-center gap-2">
                <span className="text-warning-500">
                  <DollarIcon />
                </span>
                <span className="text-sm font-medium text-gray-500">
                  Estimated Cost
                </span>
              </div>
              <p className="text-3xl font-bold text-gray-900">
                {formatCurrency(usage.estimated_cost_usd)}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Bar Chart */}
      <Card
        header={
          <h2 className="text-lg font-semibold text-gray-900">
            Queries Over Time
          </h2>
        }
      >
        <UsageBarChart data={filteredChartData} />
      </Card>
    </div>
  );
}
