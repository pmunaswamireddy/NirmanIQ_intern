'use client';
import {useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {API_URL,apiRequest} from '@/lib/api-client';
import {RoleCode,roleSchema} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';

interface IncomingEvent {
  type:string;
  message:string;
  payload?:Record<string,unknown>;
  timestamp:string;
}

// Persistent SSE connection with auto-reconnect, live cache sync, and instant forced logout
export function RealtimeBridge(){
  const router=useRouter();
  const accessToken=useAuthStore((s)=>s.accessToken);
  const logout=useAuthStore((s)=>s.logout);
  const setServerUser=useAuthStore((s)=>s.setServerUser);
  const theme=useUiStore((s)=>s.theme);
  const setLiveConnected=useUiStore((s)=>s.setLiveConnected);
  const setMaintenance=useUiStore((s)=>s.setMaintenance);
  const addNotification=useUiStore((s)=>s.addNotification);
  const setPaletteOpen=useUiStore((s)=>s.setPaletteOpen);
  const qc=useQueryClient();

  useEffect(()=>{
    document.documentElement.classList.toggle('light',theme==='light');
  },[theme]);

  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        setPaletteOpen(!useUiStore.getState().paletteOpen);
      }else if(e.key==='Escape'){
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown',onKey);
    return ()=>window.removeEventListener('keydown',onKey);
  },[setPaletteOpen]);

  useEffect(()=>{
    apiRequest<{maintenanceMode:boolean;maintenanceMessage:string}>('/auth/public-config',{silentError:true})
      .then((cfg)=>{
        if(cfg) setMaintenance(Boolean(cfg.maintenanceMode),String(cfg.maintenanceMessage||''));
      })
      .catch(()=>{/* ignore */});
  },[accessToken,setMaintenance]);

  useEffect(()=>{
    if(!accessToken){
      setLiveConnected(false);
      return;
    }
    let closed=false;
    let source:EventSource|null=null;
    let retryTimer:ReturnType<typeof setTimeout>|null=null;

    const scheduleReconnect=()=>{
      if(closed||retryTimer) return;
      retryTimer=setTimeout(()=>{
        retryTimer=null;
        connect();
      },3000);
    };

    const connect=async ()=>{
      if(closed) return;
      try{
        const {ticket}=await apiRequest<{ticket:string}>('/events/ticket',{method:'POST',silentError:true});
        if(closed||!ticket) return;
        source?.close();
        source=new EventSource(`${API_URL}/events/stream?ticket=${encodeURIComponent(ticket)}`);
        source.onopen=()=>setLiveConnected(true);
        source.onerror=()=>{
          setLiveConnected(false);
          source?.close();
          source=null;
          scheduleReconnect();
        };
        source.onmessage=(msg)=>{
          try{
            const ev=JSON.parse(msg.data) as IncomingEvent;
            if(!ev?.type) return;
            const me=useAuthStore.getState().user;

            // Instant remote logout / suspend / password-reset kick (zero page reload)
            if(ev.type==='session.revoked'){
              const targetId=String(ev.payload?.targetUserId||'');
              if(me&&targetId===me.id){
                closed=true;
                source?.close();
                logout();
                qc.clear();
                useUiStore.getState().clearNotifications();
                toast.error(String(ev.payload?.reason||ev.message||'You were signed out by Super Admin.'));
                router.replace('/login');
              }
              return;
            }

            // Instant live role promotion/demotion without reload
            if(ev.type==='role.changed'){
              const targetId=String(ev.payload?.targetUserId||'');
              const parsedRole=roleSchema.safeParse(ev.payload?.newRole);
              if(me&&targetId===me.id&&parsedRole.success){
                setServerUser({...me,role:parsedRole.data as RoleCode});
                toast.warning(`Your role was updated to ${parsedRole.data} by Super Admin.`);
                qc.invalidateQueries();
              }
              return;
            }

            const href=ev.payload?.towerId&&ev.payload?.projectId
              ?`/projects/${String(ev.payload.projectId)}/towers/${String(ev.payload.towerId)}`
              :ev.payload?.projectId
                ?`/projects/${String(ev.payload.projectId)}`
                :ev.type==='settings.updated'?'/admin':'/activity';

            addNotification({type:ev.type,message:ev.message,timestamp:ev.timestamp||new Date().toISOString(),href});

            if(ev.type==='settings.updated'&&ev.payload){
              setMaintenance(Boolean(ev.payload.maintenanceMode),String(ev.payload.maintenanceMessage||''));
              toast.info(ev.message);
            }else if(
              ev.type==='progress.updated'||
              ev.type==='comment.added'||
              ev.type==='issue.changed'||
              ev.type==='project.changed'||
              ev.type==='evidence.uploaded'||
              ev.type==='evidence.processed'
            ){
              toast.info(ev.message);
            }

            // Live invalidate every affected view without refreshing the browser
            qc.invalidateQueries({queryKey:['dashboard-stats']});
            qc.invalidateQueries({queryKey:['projects']});
            qc.invalidateQueries({queryKey:['projects-dropdown']});
            qc.invalidateQueries({queryKey:['activity']});
            qc.invalidateQueries({queryKey:['issues']});
            if(ev.payload?.projectId){
              qc.invalidateQueries({queryKey:['project',String(ev.payload.projectId)]});
              qc.invalidateQueries({queryKey:['evidence',String(ev.payload.projectId)]});
            }
            if(ev.payload?.towerId){
              qc.invalidateQueries({queryKey:['tower',String(ev.payload.towerId)]});
              qc.invalidateQueries({queryKey:['comments',String(ev.payload.towerId)]});
            }
            if(ev.type==='user.updated'){
              qc.invalidateQueries({queryKey:['admin-users']});
              qc.invalidateQueries({queryKey:['admin-sessions']});
              qc.invalidateQueries({queryKey:['admin-system']});
            }
          }catch(e){
            // ignore malformed SSE packet safely
          }
        };
      }catch(e){
        setLiveConnected(false);
        scheduleReconnect();
      }
    };

    connect();
    return ()=>{
      closed=true;
      if(retryTimer) clearTimeout(retryTimer);
      source?.close();
      setLiveConnected(false);
    };
  },[accessToken,qc,router,logout,setServerUser,setLiveConnected,setMaintenance,addNotification]);

  return null;
}
