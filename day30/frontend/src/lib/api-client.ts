import {toast} from 'sonner';
import {useAuthStore} from '@/stores/auth.store';
import {AuthUser} from '@/lib/schemas';

export const API_URL=process.env.NEXT_PUBLIC_API_URL||'http://localhost:3031';

export class ApiError extends Error {
  constructor(public status:number,message:string){
    super(message);
    this.name='ApiError';
  }
}

async function safeParseJson(res:Response):Promise<Record<string,unknown>|null>{
  try{
    const text=await res.text();
    if(!text) return null;
    const parsed=JSON.parse(text);
    return typeof parsed==='object'&&parsed!==null?parsed as Record<string,unknown>:null;
  }catch(e){
    return null;
  }
}

let refreshPromise:Promise<string|null>|null=null;

async function tryRefreshToken():Promise<string|null>{
  const {refreshToken,setSession,logout}=useAuthStore.getState();
  if(!refreshToken) return null;
  if(refreshPromise) return refreshPromise;

  refreshPromise=(async ()=>{
    try{
      const res=await fetch(`${API_URL}/auth/refresh`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({refreshToken}),
      });
      if(!res.ok){
        logout();
        return null;
      }
      const json=await safeParseJson(res);
      const data=(json?.data as {accessToken?:string;refreshToken?:string;user?:AuthUser}|undefined);
      if(!data?.accessToken||!data?.refreshToken||!data?.user){
        logout();
        return null;
      }
      setSession(data.user,data.accessToken,data.refreshToken);
      return data.accessToken;
    }catch(e){
      return null;
    }finally{
      refreshPromise=null;
    }
  })();

  return refreshPromise;
}

export interface RequestOptions {
  method?:'GET'|'POST'|'PATCH'|'DELETE';
  body?:unknown;
  headers?:Record<string,string>;
  skipAuthRetry?:boolean;
  silentError?:boolean;
}

export async function apiRequest<T>(path:string,opts:RequestOptions={}):Promise<T>{
  const {method='GET',body,headers={},skipAuthRetry=false,silentError=false}=opts;
  const token=useAuthStore.getState().accessToken;
  const reqHeaders:Record<string,string>={
    'Content-Type':'application/json',
    ...headers,
  };
  if(token) reqHeaders.Authorization=`Bearer ${token}`;

  let res:Response;
  try{
    res=await fetch(`${API_URL}${path}`,{
      method,
      headers:reqHeaders,
      body:body!==undefined?JSON.stringify(body):undefined,
    });
  }catch(e){
    const msg='Network error: unable to reach server';
    if(!silentError) toast.error(msg);
    throw new ApiError(0,msg);
  }

  // Single 401 refresh-and-retry
  if(res.status===401&&!skipAuthRetry&&!path.startsWith('/auth/login')&&!path.startsWith('/auth/refresh')){
    const newToken=await tryRefreshToken();
    if(newToken){
      return apiRequest<T>(path,{...opts,skipAuthRetry:true});
    }
    if(!silentError) toast.error('Session expired. Please sign in again.');
    throw new ApiError(401,'Session expired');
  }

  const json=await safeParseJson(res);
  if(!res.ok){
    const rawMsg=json?.message;
    const msg=Array.isArray(rawMsg)?rawMsg.join(', '):typeof rawMsg==='string'?rawMsg:`Request failed (${res.status})`;
    if(res.status>=500&&!silentError){
      toast.error('Server error. Please try again shortly.');
    }
    throw new ApiError(res.status,msg);
  }

  if(json&&'data' in json){
    return json.data as T;
  }
  return (json as unknown) as T;
}

export async function apiDownloadCsv(path:string,filename:string):Promise<void>{
  const token=useAuthStore.getState().accessToken;
  const res=await fetch(`${API_URL}${path}`,{
    method:'GET',
    headers:token?{Authorization:`Bearer ${token}`}:{},
  });
  if(!res.ok){
    toast.error(`Export failed (${res.status})`);
    throw new ApiError(res.status,'Export failed');
  }
  const text=await res.text();
  const blob=new Blob([text],{type:'text/csv;charset=utf-8;'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function apiDownloadFile(path:string,filename:string):Promise<void>{
  const token=useAuthStore.getState().accessToken;
  const res=await fetch(`${API_URL}${path}`,{
    method:'GET',
    headers:token?{Authorization:`Bearer ${token}`}:{},
  });
  if(!res.ok){
    toast.error(`Download failed (${res.status})`);
    throw new ApiError(res.status,'Download failed');
  }
  const blob=await res.blob();
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
