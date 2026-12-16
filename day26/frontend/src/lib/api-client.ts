import {toast} from 'sonner';
import {useAuthStore} from '../stores/auth.store';

const BASE_URL=import.meta.env.VITE_API_URL||'http://localhost:3026';

export class ApiClient {
  private baseUrl:string;

  constructor(baseUrl:string=BASE_URL){
    this.baseUrl=baseUrl;
  }

  private async tryRefresh():Promise<string|null>{
    const {refreshToken,setAccessToken,logout}=useAuthStore.getState();
    if(!refreshToken){logout();return null;}
    try{
      const res=await fetch(`${this.baseUrl}/auth/refresh`,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({refreshToken}),
      });
      if(!res.ok){logout();return null;}
      const data=await res.json();
      setAccessToken(data.accessToken);
      return data.accessToken;
    }catch(e){
      logout();
      return null;
    }
  }

  async request<T>(path:string,options:RequestInit={},retried:boolean=false):Promise<T>{
    const token=useAuthStore.getState().accessToken;
    const res=await fetch(`${this.baseUrl}${path}`,{
      ...options,
      headers:{
        'Content-Type':'application/json',
        ...(token?{Authorization:`Bearer ${token}`}:{}),
        ...(options.headers||{}),
      },
    });

    if(res.status===401&&!retried&&!path.startsWith('/auth/')){
      const newToken=await this.tryRefresh();
      if(newToken) return this.request<T>(path,options,true);
      toast.error('Session expired. Please log in again.');
      throw new Error('Unauthorized');
    }

    if(res.status>=500){
      toast.error('Server error (500). Please try again.');
      throw new Error(`Server Error ${res.status}`);
    }

    if(!res.ok){
      const err=await res.json().catch(()=>({}));
      const msg=err.message||`Request failed (${res.status})`;
      throw new Error(Array.isArray(msg)?msg.join(', '):msg);
    }

    return res.json() as Promise<T>;
  }

  get<T>(path:string){return this.request<T>(path,{method:'GET'});}
  post<T>(path:string,body:unknown){return this.request<T>(path,{method:'POST',body:JSON.stringify(body)});}
  put<T>(path:string,body:unknown){return this.request<T>(path,{method:'PUT',body:JSON.stringify(body)});}
}

export const apiClient=new ApiClient();
