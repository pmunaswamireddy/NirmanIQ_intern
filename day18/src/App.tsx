import React,{useState} from 'react';
import {KPI_STATS,TOWER_COMPARISON,WEEKLY_PROGRESS} from './data/dashboard.data';
import {RiskLevel} from './types/dashboard.types';
import {KpiCards} from './components/KpiCards';
import {ProjectProgressChart} from './components/ProjectProgressChart';
import {TowerComparisonChart} from './components/TowerComparisonChart';

export const App:React.FC=()=>{
  const [riskFilter,setRiskFilter]=useState<'ALL'|RiskLevel>('ALL');

  const visibleTowers=riskFilter==='ALL'
    ?TOWER_COMPARISON
    :TOWER_COMPARISON.filter((t)=>t.risk===riskFilter);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6 space-y-6">
      <header className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <span className="text-xs text-blue-400 font-bold uppercase tracking-wider">Day 18 &bull; BuildTrack Analytics</span>
          <h1 className="text-xl font-bold text-white">Charts, Dashboards & Data Visualization</h1>
          <p className="text-xs text-slate-400">KPI Stat Cards &bull; Planned vs Actual Trend &bull; Risk-Coded Tower Comparison</p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="risk-filter" className="text-slate-400 font-medium">Filter Towers:</label>
          <select
            id="risk-filter"
            value={riskFilter}
            onChange={(e)=>setRiskFilter(e.target.value as 'ALL'|RiskLevel)}
            className="p-2 bg-slate-900 border border-slate-800 rounded text-slate-200 focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Risk Levels</option>
            <option value="ON_TRACK">On Track</option>
            <option value="AT_RISK">At Risk</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </div>
      </header>

      <main className="max-w-6xl mx-auto space-y-6">
        {/* Exercise 1: KPI Stat Cards on top */}
        <KpiCards stats={KPI_STATS} />

        {/* Exercise 2: Project Progress Line Chart in middle */}
        <ProjectProgressChart data={WEEKLY_PROGRESS} />

        {/* Exercise 3: Tower Comparison Bar Chart below */}
        <TowerComparisonChart towers={visibleTowers} />
      </main>
    </div>
  );
};
