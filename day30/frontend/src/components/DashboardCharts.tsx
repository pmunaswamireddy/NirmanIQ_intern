'use client';
import React,{useState} from 'react';
import {
  ResponsiveContainer,AreaChart,Area,XAxis,YAxis,Tooltip,CartesianGrid,
  BarChart,Bar,Cell,
} from 'recharts';
import {useUiStore} from '@/stores/ui.store';
import {Card} from './ui';
import {ErrorBoundary} from './ErrorBoundary';

interface TrendPoint {
  week:string;
  planned:number;
  actual:number;
}

interface TowerPoint {
  id:string;
  name:string;
  progress:number;
  riskLevel:0|1|2;
  riskLabel:string;
}

export function DashboardCharts({trend,towers}:{trend:TrendPoint[];towers:TowerPoint[]}){
  const theme=useUiStore((s)=>s.theme);
  const isLight=theme==='light';
  const [riskFilter,setRiskFilter]=useState<'ALL'|'ON_TRACK'|'AT_RISK'|'CRITICAL'>('ALL');
  const filtered=towers.filter((t)=>{
    if(riskFilter==='ALL') return true;
    if(riskFilter==='CRITICAL') return t.riskLevel===2;
    if(riskFilter==='AT_RISK') return t.riskLevel===1;
    return t.riskLevel===0;
  });

  const barColor=(risk:0|1|2)=>risk===2?'#e11d48':risk===1?'#d97706':'#0d9488';

  const axisColor=isLight?'#475569':'#cbd5e1';
  const gridColor=isLight?'rgba(15,23,42,0.10)':'rgba(148,163,184,0.14)';
  const tooltipBox={
    backgroundColor:isLight?'#ffffff':'#0e131b',
    border:isLight?'1px solid #cbd5e1':'1px solid rgba(255,255,255,0.16)',
    borderRadius:'10px',
    color:isLight?'#0f172a':'#f3f4f6',
    fontSize:'12px',
    boxShadow:isLight?'0 10px 25px -10px rgba(15,23,42,0.22)':'0 14px 30px -12px rgba(0,0,0,0.75)',
  };
  const labelStyle={color:isLight?'#0f172a':'#f8fafc',fontWeight:600,marginBottom:'4px'};
  const itemStyle={color:isLight?'#334155':'#e2e8f0',fontWeight:500};
  const barCursor={fill:isLight?'rgba(15,23,42,0.06)':'rgba(148,163,184,0.10)'};

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <ErrorBoundary fallbackTitle="Trend chart unavailable">
        <Card className="overflow-hidden">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-400">Schedule Velocity</p>
              <h3 className="text-sm font-semibold text-white">Planned vs Actual Completion</h3>
            </div>
            <span className="rounded-md border border-slate-700/80 px-2 py-0.5 font-mono text-[10px] text-slate-400">8 WK</span>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{top:8,right:8,left:-16,bottom:0}}>
                <defs>
                  <linearGradient id="btActualFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14b8a6" stopOpacity={isLight?0.30:0.40} />
                    <stop offset="95%" stopColor="#14b8a6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="btPlannedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={isLight?0.15:0.20} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="week" stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[0,100]} stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v)=>`${v}%`} />
                <Tooltip contentStyle={tooltipBox} labelStyle={labelStyle} itemStyle={itemStyle} />
                <Area type="monotone" dataKey="planned" name="Planned %" stroke={isLight?'#0284c7':'#38bdf8'} strokeDasharray="4 4" strokeWidth={2} fill="url(#btPlannedFill)" />
                <Area type="monotone" dataKey="actual" name="Actual %" stroke={isLight?'#0d9488':'#14b8a6'} strokeWidth={2.5} fill="url(#btActualFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </ErrorBoundary>

      <ErrorBoundary fallbackTitle="Tower comparison chart unavailable">
        <Card className="overflow-hidden">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-widest text-teal-400">Structural Risk</p>
              <h3 className="text-sm font-semibold text-white">Tower Completion Comparison</h3>
            </div>
            <select
              aria-label="Filter towers by risk"
              value={riskFilter}
              onChange={(e)=>setRiskFilter(e.target.value as typeof riskFilter)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200"
            >
              <option value="ALL">All Risks</option>
              <option value="ON_TRACK">On Track</option>
              <option value="AT_RISK">At Risk</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={filtered} layout="vertical" margin={{left:0,right:12}}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" domain={[0,100]} stroke={axisColor} fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v)=>`${v}%`} />
                <YAxis type="category" dataKey="name" stroke={axisColor} fontSize={11} width={72} tickLine={false} axisLine={false} />
                <Tooltip cursor={barCursor} contentStyle={tooltipBox} labelStyle={labelStyle} itemStyle={itemStyle} />
                <Bar dataKey="progress" name="Progress %" radius={[0,8,8,0]} barSize={18}>
                  {filtered.map((t)=>(
                    <Cell key={t.id} fill={barColor(t.riskLevel)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </ErrorBoundary>
    </div>
  );
}
