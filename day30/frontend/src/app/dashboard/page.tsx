'use client';
import React from 'react';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {apiRequest} from '@/lib/api-client';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge,Skeleton,EmptyState} from '@/components/ui';
import {DashboardCharts} from '@/components/DashboardCharts';

interface DashboardStats {
  totalProjects:number;
  totalTowers:number;
  completedFloors:number;
  totalFloors:number;
  overallProgress:number;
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
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">BuildTrack Overview</p>
          <h1 className="text-2xl font-bold text-white">Construction Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          {data&&<Badge label={data.cacheHit?'Cached (TTL)':'Live Data'} tone={data.cacheHit?'amber':'emerald'} />}
          <Link href="/projects" className="rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400">
            View Projects
          </Link>
        </div>
      </div>

      {isLoading?(
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" />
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
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs uppercase tracking-wider text-slate-400">Total Projects</p>
              <p className="mt-2 text-3xl font-bold text-white">{data.totalProjects}</p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-slate-400">Active Towers</p>
              <p className="mt-2 text-3xl font-bold text-white">{data.totalTowers}</p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-slate-400">Floors Completed</p>
              <p className="mt-2 text-3xl font-bold text-emerald-400">{data.completedFloors}<span className="text-base text-slate-500">/{data.totalFloors}</span></p>
            </Card>
            <Card>
              <p className="text-xs uppercase tracking-wider text-slate-400">Overall Progress</p>
              <p className="mt-2 text-3xl font-bold text-sky-400">{data.overallProgress}%</p>
            </Card>
          </div>

          <DashboardCharts trend={data.weeklyTrend} towers={data.towerComparison} />
        </div>
      )}
    </AuthGate>
  );
}
