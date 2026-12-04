import React from 'react';

interface EmptyStateProps {
  title:string;
  description:string;
  ctaLabel:string;
  onAction:()=>void;
  icon:'projects'|'towers'|'activity';
}

const ICONS:Record<EmptyStateProps['icon'],React.ReactNode>={
  projects:(
    <svg className="w-10 h-10 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
    </svg>
  ),
  towers:(
    <svg className="w-10 h-10 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  ),
  activity:(
    <svg className="w-10 h-10 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
    </svg>
  ),
};

export const EmptyState:React.FC<EmptyStateProps>=({title,description,ctaLabel,onAction,icon})=>(
  <div className="p-8 rounded-xl border border-dashed border-slate-700 bg-slate-900/60 flex flex-col items-center text-center space-y-3">
    <div className="p-3 rounded-full bg-slate-950 border border-slate-800">{ICONS[icon]}</div>
    <div className="space-y-1">
      <h3 className="text-sm font-bold text-white">{title}</h3>
      <p className="text-xs text-slate-400 max-w-sm">{description}</p>
    </div>
    <button
      type="button"
      onClick={onAction}
      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
    >
      {ctaLabel}
    </button>
  </div>
);
