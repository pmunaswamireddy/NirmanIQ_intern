'use client';
import {useEffect} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';
import {API_URL,apiRequest} from '@/lib/api-client';
import {useAuthStore} from '@/stores/auth.store';
import {useUiStore} from '@/stores/ui.store';

interface IncomingEvent {
  type:string;
  message:string;
  payload?:Record<string,unknown>;
  timestamp:string;
}

// Connects to NestJS SSE using a short-lived ticket (no long-lived JWT in URLs)
export function RealtimeBridge(){
  const accessToken=useAuthStore((s)=>s.accessToken);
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

    const connect=async ()=>{
      try{
        const {ticket}=await apiRequest<{ticket:string}>('/events/ticket',{method:'POST',silentError:true});
        if(closed||!ticket) return;
        source=new EventSource(`${API_URL}/events/stream?ticket=${encodeURIComponent(ticket)}`);
        source.onopen=()=>setLiveConnected(true);
        source.onerror=()=>setLiveConnected(false);
        source.onmessage=(msg)=>{
          try{
            const ev=JSON.parse(msg.data) as IncomingEvent;
            if(!ev?.type) return;
            const href=ev.payload?.projectId?`/projects/${String(ev.payload.projectId)}`:ev.type==='settings.updated'?'/admin':'/activity';
            addNotification({type:ev.type,message:ev.message,timestamp:ev.timestamp||new Date().toISOString(),href});
            if(ev.type==='settings.updated'&&ev.payload){
              setMaintenance(Boolean(ev.payload.maintenanceMode),String(ev.payload.maintenanceMessage||''));
              toast.info(ev.message);
            }else if(ev.type==='progress.updated'||ev.type==='issue.changed'){
              toast.info(ev.message);
            }
            qc.invalidateQueries({queryKey:['dashboard-stats']});
            qc.invalidateQueries({queryKey:['projects']});
            qc.invalidateQueries({queryKey:['activity']});
            qc.invalidateQueries({queryKey:['issues']});
            if(ev.payload?.projectId){
              qc.invalidateQueries({queryKey:['project',String(ev.payload.projectId)]});
              qc.invalidateQueries({queryKey:['evidence',String(ev.payload.projectId)]});
            }
            if(ev.payload?.towerId){
              qc.invalidateQueries({queryKey:['comments',String(ev.payload.towerId)]});
            }
            if(ev.type==='user.updated'){
              qc.invalidateQueries({queryKey:['admin-users']});
              qc.invalidateQueries({queryKey:['admin-system']});
            }
          }catch(e){
            // ignore malformed SSE packet safely
          }
        };
      }catch(e){
        setLiveConnected(false);
      }
    };

    connect();
    return ()=>{
      closed=true;
      source?.close();
      setLiveConnected(false);
    };
  },[accessToken,qc,setLiveConnected,setMaintenance,addNotification]);

  return null;
}
