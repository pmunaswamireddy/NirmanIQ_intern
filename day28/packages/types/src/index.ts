export type ProjectStatus='PLANNING'|'ACTIVE'|'COMPLETED'|'ON_HOLD';
export type UserRole='PM'|'PE'|'SE'|'SA';

export interface TowerDto {
  id:string;
  name:string;
  progress:number;
}

export interface ProjectDto {
  id:string;
  name:string;
  location:string;
  status:ProjectStatus;
  progress:number;
  towers?:TowerDto[];
}

export interface CreateProjectInput {
  name:string;
  location:string;
  status?:ProjectStatus;
}

export interface PaginatedResponse<T> {
  data:T[];
  total:number;
  page:number;
  limit:number;
}
