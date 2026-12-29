'use client';
import React from 'react';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from '@/lib/api-client';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {DashboardCharts} from '@/components/DashboardCharts';
import {ProgressRing} from '@/components/ProgressRing';

interface DashboardStats {
  totalProjects:number;
  totalTowers:number;
  completedFloors:number;
  totalFloors:number;
  overallProgress:number;
  openIssues:number;
  criticalIssues:number;
  cacheHit:boolean;
  weeklyTrend:{week:string;planned:number;actual:number}[];
  towerComparison:{id:string;name:string;progress:number;riskLevel:0|1|2;riskLabel:string}[];
}

export default function DashboardPage(){
  const {data,isLoading,isError,refetch}=useQuery({
    queryKey:['dashboard-stats'],
    queryFn:()=>apiRequest<DashboardStats>('/dashboard/stats'),
  });

  return (
    <AuthGate>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3 bt-animate-in">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-widest text-amber-400">BuildTrack • Field Command</p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">Construction Portfolio</h1>
        </div>
        <div className="flex items-center gap-2">
          {data&&<Badge label={data.cacheHit?'Cached (TTL)':'Live Telemetry'} tone={data.cacheHit?'amber':'emerald'} />}
          <Link href="/issues" className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800">
            Snag Tracker
          </Link>
          <Link href="/projects" className="rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400">
            Open Projects
          </Link>
        </div>
      </div>

      {isLoading?(
        <div className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-44 lg:col-span-4" />
            <Skeleton className="h-44 lg:col-span-8" />
          </div>
          <Skeleton className="h-72" />
        </div>
      ):isError||!data?(
        <EmptyState
          title="Unable to load dashboard metrics"
          description="The backend API may be starting up. Check connection and try again."
          action={<button type="button" onClick={()=>refetch()} className="rounded-lg bg-slate-800 px-4 py-2 text-sm text-white">Retry</button>}
        />
      ):(
        <div className="space-y-6 bt-animate-in">
          {/* Bento Hero Grid */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="flex flex-wrap items-center justify-between gap-4 lg:col-span-5">
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-widest text-teal-400">Portfolio Completion</p>
                <h2 className="text-lg font-bold text-white">Overall Site Velocity</h2>
                <p className="max-w-[200px] text-xs text-slate-400">
                  <span className="font-mono tabular-nums text-white">{data.completedFloors}</span> of <span className="font-mono tabular-nums text-white">{data.totalFloors}</span> structural floors signed off.
                </p>
                <div className="pt-2 flex gap-2">
                  <Badge label={`${data.totalTowers} Towers`} tone="sky" />
                  {data.criticalIssues>0&&<Badge label={`${data.criticalIssues} Critical`} tone="rose" />}
                </div>
              </div>
              <ProgressRing value={data.overallProgress} size={124} stroke={10} label="Complete" />
            </Card>

            <div className="grid grid-cols-2 gap-4 lg:col-span-7 sm:grid-cols-4">
              <Card interactive>
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Projects</p>
                <p className="tabular-nums mt-3 text-3xl font-bold text-white">{data.totalProjects}</p>
                <p className="mt-1 text-[11px] text-teal-400">Active sites</p>
              </Card>
              <Card interactive>
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Towers</p>
                <p className="tabular-nums mt-3 text-3xl font-bold text-white">{data.totalTowers}</p>
                <p className="mt-1 text-[11px] text-sky-400">Tracked blocks</p>
              </Card>
              <Card interactive>
                <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Floors Done</p>
                <p className="tabular-nums mt-3 text-3xl font-bold text-teal-400">{data.completedFloors}</p>
                <p className="mt-1 text-[11px] text-slate-400">of {data.totalFloors} total</p>
              </Card>
              <Link href="/issues">
                <Card interactive className="h-full">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">Open Snags</p>
                  <p className="tabular-nums mt-3 text-3xl font-bold text-amber-400">{data.openIssues??0}</p>
                  <p className="mt-1 text-[11px] text-rose-400">{data.criticalIssues??0} critical</p>
                </Card>
              </Link>
            </div>
          </div>

          <DashboardCharts trend={data.weeklyTrend} towers={data.towerComparison} />

          {/* Tower Pulse Strip */}
          <Card>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-sky-400">Structural Pulse</p>
                <h3 className="text-sm font-semibold text-white">Live Tower Status</h3>
              </div>
              <Link href="/projects" className="text-xs text-amber-400 hover:underline">Manage all projects →</Link>
            </div>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              {data.towerComparison.map((t)=>(
                <div key={t.id} className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-white">{t.name}</span>
                    <span className={`tabular-nums font-mono text-xs font-bold ${
                      t.riskLevel===2?'text-rose-400':t.riskLevel===1?'text-amber-400':'text-teal-400'
                    }`}>{t.progress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${
                        t.riskLevel===2?'bg-rose-500':t.riskLevel===1?'bg-amber-500':'bg-teal-500'
                      }`}
                      style={{width:`${t.progress}%`}}
                    />
                  </div>
                  <p className="mt-2 text-[10px] uppercase tracking-wider text-slate-500">{t.riskLabel}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AuthGate>
  );
}
