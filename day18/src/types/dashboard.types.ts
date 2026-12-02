export type RiskLevel='ON_TRACK'|'AT_RISK'|'CRITICAL';

export interface KpiStat {
  id:string;
  label:string;
  value:number;
  unit?:string;
  prevWeekValue:number;
  changePct:number;
  trend:'up'|'down'|'flat';
  subtitle:string;
}

export interface WeeklyProgressPoint {
  week:string;
  planned:number;
  actual:number;
}

export interface TowerProgressItem {
  id:string;
  name:string;
  project:string;
  progress:number;
  floorsDone:number;
  totalFloors:number;
  risk:RiskLevel;
}
