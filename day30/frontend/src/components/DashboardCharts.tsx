'use client';
import React,{useState} from 'react';
import {
  ResponsiveContainer,LineChart,Line,XAxis,YAxis,Tooltip,CartesianGrid,
  BarChart,Bar,Cell,
} from 'recharts';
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
  const [riskFilter,setRiskFilter]=useState<'ALL'|'ON_TRACK'|'AT_RISK'|'CRITICAL'>('ALL');
  const filtered=towers.filter((t)=>{
    if(riskFilter==='ALL') return true;
    if(riskFilter==='CRITICAL') return t.riskLevel===2;
    if(riskFilter==='AT_RISK') return t.riskLevel===1;
    return t.riskLevel===0;
  });

  const barColor=(risk:0|1|2)=>risk===2?'#f43f5e':risk===1?'#f59e0b':'#10b981';

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <ErrorBoundary fallbackTitle="Trend chart unavailable">
        <Card className="overflow-hidden">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Planned vs Actual Progress</h3>
              <p className="text-xs text-slate-400">8-week cumulative site completion</p>
            </div>
          </div>
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{top:8,right:8,left:-16,bottom:0}}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="week" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[0,100]} stroke="#94a3b8" fontSize={12} tickFormatter={(v)=>`${v}%`} />
                <Tooltip contentStyle={{background:'#0f172a',border:'1px solid #1e293b',color:'#e2e8f0'}} />
                <Line type="monotone" dataKey="planned" name="Planned %" stroke="#38bdf8" strokeDasharray="5 5" strokeWidth={2} />
                <Line type="monotone" dataKey="actual" name="Actual %" stroke="#10b981" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </ErrorBoundary>

      <ErrorBoundary fallbackTitle="Tower comparison chart unavailable">
        <Card className="overflow-hidden">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Tower Comparison by Risk</h3>
              <p className="text-xs text-slate-400">Color-coded by schedule risk level</p>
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
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis type="number" domain={[0,100]} stroke="#94a3b8" fontSize={12} tickFormatter={(v)=>`${v}%`} />
                <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={12} width={72} />
                <Tooltip contentStyle={{background:'#0f172a',border:'1px solid #1e293b',color:'#e2e8f0'}} />
                <Bar dataKey="progress" name="Progress %" radius={[0,6,6,0]}>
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
