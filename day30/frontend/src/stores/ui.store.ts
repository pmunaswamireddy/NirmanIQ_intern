import {create} from 'zustand';
import {persist,createJSONStorage} from 'zustand/middleware';
import {uiStorageSchema} from '@/lib/schemas';
import {createValidatedStorage} from '@/lib/safe-storage';

export interface NotificationItem {
  id:string;
  type:string;
  message:string;
  timestamp:string;
  read:boolean;
  href?:string;
}

interface UiState {
  compactMode:boolean;
  lastSearch:string;
  theme:'dark'|'light';
  liveConnected:boolean;
  maintenanceMode:boolean;
  maintenanceMessage:string;
  paletteOpen:boolean;
  notifications:NotificationItem[];
  toggleCompact:()=>void;
  setLastSearch:(q:string)=>void;
  toggleTheme:()=>void;
  setLiveConnected:(v:boolean)=>void;
  setMaintenance:(mode:boolean,message:string)=>void;
  setPaletteOpen:(open:boolean)=>void;
  addNotification:(n:Omit<NotificationItem,'id'|'read'>)=>void;
  markAllRead:()=>void;
  clearNotifications:()=>void;
}

const uiStorage=createValidatedStorage(uiStorageSchema);

export const useUiStore=create<UiState>()(
  persist(
    (set)=>({
      compactMode:false,
      lastSearch:'',
      theme:'dark',
      liveConnected:false,
      maintenanceMode:false,
      maintenanceMessage:'',
      paletteOpen:false,
      notifications:[],
      toggleCompact:()=>set((s)=>({compactMode:!s.compactMode})),
      setLastSearch:(q)=>set({lastSearch:typeof q==='string'?q.slice(0,100):''}),
      toggleTheme:()=>set((s)=>({theme:s.theme==='dark'?'light':'dark'})),
      setLiveConnected:(v)=>set({liveConnected:v}),
      setMaintenance:(maintenanceMode,maintenanceMessage)=>set({maintenanceMode,maintenanceMessage}),
      setPaletteOpen:(paletteOpen)=>set({paletteOpen}),
      addNotification:(n)=>set((s)=>({
        notifications:[
          {...n,id:`${Date.now()}-${Math.random().toString(36).slice(2,7)}`,read:false},
          ...s.notifications,
        ].slice(0,20),
      })),
      markAllRead:()=>set((s)=>({notifications:s.notifications.map((n)=>({...n,read:true}))})),
      clearNotifications:()=>set({notifications:[]}),
    }),
    {
      name:'buildtrack_d30_ui',
      storage:createJSONStorage(()=>uiStorage),
      partialize:(s)=>({
        compactMode:s.compactMode,
        lastSearch:s.lastSearch,
        theme:s.theme,
      }),
    },
  ),
);
