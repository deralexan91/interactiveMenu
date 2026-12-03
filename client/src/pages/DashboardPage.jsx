import { useState } from 'react';
import * as dashboard from '../services/dashboardService.js';
import { useDashboard } from '../hooks/useDashboard.js';
import AdminLayout from '../components/admin/AdminLayout.jsx';
import DashboardLayout from '../components/dashboard/DashboardLayout.jsx';
import PeriodSelector from '../components/dashboard/PeriodSelector.jsx';
import SummaryCards from '../components/dashboard/SummaryCards.jsx';
import TopItemsChart, { BottomItems, CategoriesChart } from '../components/dashboard/TopItemsChart.jsx';
import PeakHoursChart from '../components/dashboard/PeakHoursChart.jsx';
import TrendChart from '../components/dashboard/TrendChart.jsx';
import SuggestionStats from '../components/dashboard/SuggestionStats.jsx';

const RANGE_KEY = 'menuia_dashboard_range';

function initialRange() {
  try {
    return JSON.parse(localStorage.getItem(RANGE_KEY)) || { period: '7d' };
  } catch {
    return { period: '7d' };
  }
}

export default function DashboardPage() {
  const [range, setRange] = useState(initialRange);
  const [granularity, setGranularity] = useState('day');

  function changeRange(next) {
    setRange(next);
    try {
      localStorage.setItem(RANGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }

  // A one-day trend line is meaningless: "Hoy" still shows the last 30 days of trend.
  const trendRange = range.period === 'today' ? { period: '30d' } : range;

  const summary = useDashboard(() => dashboard.fetchSummary(), null);
  const top = useDashboard(dashboard.fetchTopItems, range);
  const bottom = useDashboard(dashboard.fetchBottomItems, range);
  const categories = useDashboard(dashboard.fetchCategories, range);
  const peak = useDashboard(dashboard.fetchPeakHours, range);
  const trends = useDashboard(dashboard.fetchTrends, trendRange, granularity);
  const suggestions = useDashboard(dashboard.fetchSuggestions, range);

  return (
    <AdminLayout title="Analítica">
      <DashboardLayout>
        <SummaryCards state={summary} />
        <div className="sticky top-[57px] z-10 -mx-4 bg-canvas/95 px-4 py-2 backdrop-blur lg:top-[61px] lg:-mx-8 lg:px-8">
          <PeriodSelector value={range} onChange={changeRange} />
        </div>
        <TrendChart state={trends} granularity={granularity} onGranularity={setGranularity} />
        <div className="grid gap-6 lg:grid-cols-2">
          <TopItemsChart state={top} />
          <BottomItems state={bottom} />
          <PeakHoursChart state={peak} />
          <CategoriesChart state={categories} />
        </div>
        <SuggestionStats state={suggestions} />
      </DashboardLayout>
    </AdminLayout>
  );
}
