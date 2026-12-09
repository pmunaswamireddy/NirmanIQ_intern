import {Injectable} from '@nestjs/common';

export interface ProjectItem {
  id:string;
  name:string;
  status:'ACTIVE'|'COMPLETED'|'ON_HOLD';
  createdAt:string;
  progress:number;
}

export interface ProjectQueryParams {
  page?:number;
  limit?:number;
  sort?:'createdAt'|'name'|'progress';
  order?:'asc'|'desc';
  search?:string;
  status?:string;
  startDate?:string;
}

const SAMPLE_PROJECTS:ProjectItem[]=Array.from({length:25},(_,i)=>{
  const idx=i+1;
  const statuses:ProjectItem['status'][]=['ACTIVE','COMPLETED','ON_HOLD'];
  const day=String((idx%28)+1).padStart(2,'0');
  const month=idx<=10?'01':'06';
  return {
    id:`prj-${idx}`,
    name:idx%2===0?`Tower Block ${idx}`:`Skyline Site ${idx}`,
    status:statuses[idx%3],
    createdAt:`2024-${month}-${day}T10:00:00Z`,
    progress:(idx*7)%101,
  };
});

@Injectable()
export class ProjectsQueryService {
  findOffsetPaginated(query:ProjectQueryParams){
    let list=[...SAMPLE_PROJECTS];

    if(query.search){
      const q=query.search.toLowerCase().trim();
      list=list.filter((p)=>p.name.toLowerCase().includes(q));
    }
    if(query.status&&query.status!=='ALL'){
      list=list.filter((p)=>p.status===query.status);
    }
    if(query.startDate){
      list=list.filter((p)=>p.createdAt.slice(0,10)>=query.startDate!);
    }

    const sortField=query.sort||'createdAt';
    const order=query.order||'desc';
    list.sort((a,b)=>{
      const vA=a[sortField];
      const vB=b[sortField];
      if(vA<vB) return order==='asc'?-1:1;
      if(vA>vB) return order==='asc'?1:-1;
      return 0;
    });

    const total=list.length;
    const limit=Math.max(1,Number(query.limit)||10);
    const page=Math.max(1,Number(query.page)||1);
    const totalPages=Math.ceil(total/limit)||1;
    const start=(page-1)*limit;
    const data=list.slice(start,start+limit);

    return {
      data,
      pagination:{total,page,limit,totalPages},
    };
  }

  // Cursor pagination pattern for activity feeds
  findCursorPaginated(cursorId?:string,limit:number=5){
    const startIdx=cursorId?SAMPLE_PROJECTS.findIndex((p)=>p.id===cursorId)+1:0;
    const slice=SAMPLE_PROJECTS.slice(startIdx,startIdx+limit);
    const nextCursor=slice.length===limit?slice[slice.length-1].id:null;
    return {data:slice,nextCursor};
  }
}
