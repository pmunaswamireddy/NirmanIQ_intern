import {useQuery,useMutation,useQueryClient,keepPreviousData} from '@tanstack/react-query';
import {toast} from 'sonner';
import {apiClient} from '../lib/api-client';

export interface ProjectItem {
  id:string;
  name:string;
  location:string;
  status:string;
  progress:number;
  towerCount:number;
}

export interface PaginatedProjects {
  data:ProjectItem[];
  pagination:{total:number;page:number;limit:number;totalPages:number};
}

export interface DashboardStats {
  totalProjects:number;
  totalTowers:number;
  avgProgress:number;
}

export const useDashboardStats=(enabled:boolean)=>{
  return useQuery({
    queryKey:['dashboard','stats'],
    queryFn:()=>apiClient.get<DashboardStats>('/dashboard/stats'),
    enabled,
  });
};

export const useProjects=(filters:{page:number;search:string},enabled:boolean)=>{
  const sp=new URLSearchParams({page:String(filters.page),limit:'6',search:filters.search});
  return useQuery({
    queryKey:['projects',filters],
    queryFn:()=>apiClient.get<PaginatedProjects>(`/projects?${sp.toString()}`),
    placeholderData:keepPreviousData,
    enabled,
  });
};

export const useProject=(id:string|null)=>{
  return useQuery({
    queryKey:['project',id],
    queryFn:()=>apiClient.get<ProjectItem>(`/projects/${id}`),
    enabled:Boolean(id),
  });
};

export const useCreateProject=()=>{
  const qc=useQueryClient();
  return useMutation({
    mutationFn:(payload:{name:string;location:string;towerCount:number})=>apiClient.post<ProjectItem>('/projects',payload),
    onSuccess:(created)=>{
      toast.success(`Created project "${created.name}"`);
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['dashboard']});
    },
  });
};

export const useUpdateProject=()=>{
  const qc=useQueryClient();
  return useMutation({
    mutationFn:({id,progress,status}:{id:string;progress:number;status:string})=>
      apiClient.put<ProjectItem>(`/projects/${id}`,{progress,status}),
    onSuccess:(_res,vars)=>{
      toast.success('Project updated');
      qc.invalidateQueries({queryKey:['projects']});
      qc.invalidateQueries({queryKey:['project',vars.id]});
      qc.invalidateQueries({queryKey:['dashboard']});
    },
  });
};
