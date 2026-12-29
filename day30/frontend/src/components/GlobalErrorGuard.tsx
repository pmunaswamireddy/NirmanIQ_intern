'use client';
import React,{useEffect} from 'react';
import {toast} from 'sonner';
import {useAuthStore} from '@/stores/auth.store';
import {apiRequest,ApiError} from '@/lib/api-client';
import {AuthUser,authUserSchema} from '@/lib/schemas';

// Syncs role from backend /auth/me and traps uncaught global errors
export function GlobalErrorGuard({children}:{children:React.ReactNode}){
  const accessToken=useAuthStore((s)=>s.accessToken);
  const tamperRecovered=useAuthStore((s)=>s.tamperRecovered);
  const clearTamperFlag=useAuthStore((s)=>s.clearTamperFlag);
  const setServerUser=useAuthStore((s)=>s.setServerUser);
  const logout=useAuthStore((s)=>s.logout);

  useEffect(()=>{
    const onError=(event:ErrorEvent)=>{
      event.preventDefault();
      toast.error('Recovered from an unexpected client error.');
    };
    const onRejection=(event:PromiseRejectionEvent)=>{
      event.preventDefault();
      const reason=event.reason;
      const msg=reason instanceof ApiError?reason.message:'An async request failed safely.';
      if(!(reason instanceof ApiError&&reason.status===401)){
        toast.error(msg);
      }
    };
    // Detect cross-tab localStorage tampering or sign-out immediately
    const onStorage=(event:StorageEvent)=>{
      if(event.key!=='buildtrack_d30_auth') return;
      if(!event.newValue){
        logout();
        return;
      }
      try{
        const parsed=JSON.parse(event.newValue);
        const role=parsed?.state?.user?.role;
        const current=useAuthStore.getState().user;
        if(current&&role&&role!==current.role){
          apiRequest<AuthUser>('/auth/me',{silentError:true})
            .then((me)=>setServerUser(me))
            .catch(()=>logout());
          toast.warning('Cross-tab session change detected — re-verifying with server.');
        }
      }catch(e){
        logout();
        toast.warning('Tampered local session cleared safely.');
      }
    };
    window.addEventListener('error',onError);
    window.addEventListener('unhandledrejection',onRejection);
    window.addEventListener('storage',onStorage);
    return ()=>{
      window.removeEventListener('error',onError);
      window.removeEventListener('unhandledrejection',onRejection);
      window.removeEventListener('storage',onStorage);
    };
  },[logout,setServerUser]);

  useEffect(()=>{
    if(tamperRecovered){
      toast.warning('Corrupted or tampered local session data was cleared safely.');
      clearTamperFlag();
    }
  },[tamperRecovered,clearTamperFlag]);

  // Overwrite any DevTools-edited localStorage role with server truth from /auth/me
  useEffect(()=>{
    if(!accessToken) return;
    let active=true;
    apiRequest<AuthUser>('/auth/me',{silentError:true})
      .then((me)=>{
        if(!active) return;
        const parsed=authUserSchema.safeParse(me);
        if(parsed.success){
          const current=useAuthStore.getState().user;
          if(current&&current.role!==parsed.data.role){
            toast.warning(`Session role verified as ${parsed.data.role} by server.`);
          }
          setServerUser(parsed.data);
        }
      })
      .catch((err)=>{
        if(!active) return;
        if(err instanceof ApiError&&err.status===401){
          logout();
        }
      });
    return ()=>{active=false;};
  },[accessToken,setServerUser,logout]);

  return <>{children}</>;
}
