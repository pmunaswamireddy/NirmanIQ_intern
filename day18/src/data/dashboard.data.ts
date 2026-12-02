import type {KpiStat,RiskLevel,TowerProgressItem,WeeklyProgressPoint} from '../types/dashboard.types.ts';

// Color-blind safe palette (Okabe-Ito inspired) with explicit text labels
export const RISK_META:Record<RiskLevel,{label:string;color:string;badgeClass:string}>={
  ON_TRACK:{label:'On Track',color:'#10b981',badgeClass:'bg-emerald-950 text-emerald-300 border-emerald-700'},
  AT_RISK:{label:'At Risk',color:'#f59e0b',badgeClass:'bg-amber-950 text-amber-300 border-amber-700'},
  CRITICAL:{label:'Critical',color:'#f43f5e',badgeClass:'bg-rose-950 text-rose-300 border-rose-700'},
};

export const calcWeeklyChange=(current:number,previous:number):{changePct:number;trend:'up'|'down'|'flat'}=>{
  if(previous===0) return {changePct:0,trend:'flat'};
  const diff=((current-previous)/previous)*100;
  const rounded=Number(diff.toFixed(1));
  if(rounded>0) return {changePct:rounded,trend:'up'};
  if(rounded<0) return {changePct:rounded,trend:'down'};
  return {changePct:0,trend:'flat'};
};

export const KPI_STATS:KpiStat[]=[
  {
    id:'total-projects',
    label:'Total Projects',
    value:14,
    prevWeekValue:12,
    ...calcWeeklyChange(14,12),
    subtitle:'2 new sites onboarded',
  },
  {
    id:'active-towers',
    label:'Active Towers',
    value:38,
    prevWeekValue:40,
    ...calcWeeklyChange(38,40),
    subtitle:'2 towers completed handover',
  },
  {
    id:'floors-completed',
    label:'Floors Completed',
    value:284,
    prevWeekValue:256,
    ...calcWeeklyChange(284,256),
    subtitle:'+28 slabs poured this week',
  },
];

export const WEEKLY_PROGRESS:WeeklyProgressPoint[]=[
  {week:'Wk 1',planned:10,actual:8},
  {week:'Wk 2',planned:20,actual:19},
  {week:'Wk 3',planned:32,actual:28},
  {week:'Wk 4',planned:45,actual:41},
  {week:'Wk 5',planned:58,actual:56},
  {week:'Wk 6',planned:70,actual:64},
  {week:'Wk 7',planned:82,actual:76},
  {week:'Wk 8',planned:92,actual:88},
];

export const TOWER_COMPARISON:TowerProgressItem[]=[
  {id:'t1',name:'Tower A',project:'Skyline Heights',progress:92,floorsDone:23,totalFloors:25,risk:'ON_TRACK'},
  {id:'t2',name:'Tower B',project:'Skyline Heights',progress:78,floorsDone:19,totalFloors:25,risk:'ON_TRACK'},
  {id:'t3',name:'Tower C',project:'Metro Plaza',progress:54,floorsDone:11,totalFloors:20,risk:'AT_RISK'},
  {id:'t4',name:'Tower D',project:'Metro Plaza',progress:31,floorsDone:6,totalFloors:20,risk:'CRITICAL'},
  {id:'t5',name:'Tower E',project:'Harbor View',progress:84,floorsDone:15,totalFloors:18,risk:'ON_TRACK'},
  {id:'t6',name:'Tower F',project:'Harbor View',progress:48,floorsDone:9,totalFloors:18,risk:'AT_RISK'},
];
