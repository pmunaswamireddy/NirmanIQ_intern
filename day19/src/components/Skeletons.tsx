import React from 'react';

export const ProjectListSkeleton:React.FC=()=>(
  <div aria-busy="true" aria-label="Loading projects" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
    {[1,2,3].map((i)=>(
      <div key={i} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 animate-pulse">
        <div className="flex justify-between items-center">
          <div className="h-4 w-28 bg-slate-800 rounded" />
          <div className="h-5 w-14 bg-slate-800 rounded-full" />
        </div>
        <div className="h-3 w-24 bg-slate-800/80 rounded" />
        <div className="h-2 w-full bg-slate-800 rounded-full" />
      </div>
    ))}
  </div>
);

export const TowerGridSkeleton:React.FC=()=>(
  <div aria-busy="true" aria-label="Loading towers" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
    {[1,2,3,4].map((i)=>(
      <div key={i} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5 animate-pulse">
        <div className="h-4 w-20 bg-slate-800 rounded" />
        <div className="h-6 w-12 bg-slate-800 rounded" />
        <div className="h-2 w-full bg-slate-800 rounded-full" />
      </div>
    ))}
  </div>
);

export const ActivityLogSkeleton:React.FC=()=>(
  <div aria-busy="true" aria-label="Loading activity log" className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-slate-900">
    {[1,2,3,4].map((i)=>(
      <div key={i} className="p-3 flex items-center justify-between gap-4 animate-pulse">
        <div className="flex items-center gap-3 flex-1">
          <div className="h-3 w-20 bg-slate-800 rounded" />
          <div className="h-3 w-48 bg-slate-800 rounded" />
        </div>
        <div className="h-5 w-16 bg-slate-800 rounded" />
      </div>
    ))}
  </div>
);
