import React from 'react';
import {KpiStat} from '../types/dashboard.types';

interface KpiCardsProps {
  stats:KpiStat[];
}

export const KpiCards:React.FC<KpiCardsProps>=({stats})=>{
  return (
    <section aria-label="Key Performance Indicators" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {stats.map((item)=>{
        const isUp=item.trend==='up';
        const isDown=item.trend==='down';
        const deltaColor=isUp?'text-emerald-400 bg-emerald-950/70 border-emerald-800':isDown?'text-rose-400 bg-rose-950/70 border-rose-800':'text-slate-400 bg-slate-800 border-slate-700';

        return (
          <article
            key={item.id}
            tabIndex={0}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{item.label}</span>
              <span
                aria-label={`${Math.abs(item.changePct)}% ${item.trend} from last week`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${deltaColor}`}
              >
                {isUp&&<span aria-hidden="true">&#9650;</span>}
                {isDown&&<span aria-hidden="true">&#9660;</span>}
                {!isUp&&!isDown&&<span aria-hidden="true">&bull;</span>}
                <span>{isUp?'+':''}{item.changePct}%</span>
              </span>
            </div>

            <div className="text-3xl font-bold text-white font-mono">
              {item.value}{item.unit||''}
            </div>

            <p className="text-xs text-slate-400">
              {item.subtitle} <span className="text-slate-500">(vs {item.prevWeekValue} last wk)</span>
            </p>
          </article>
        );
      })}
    </section>
  );
};
