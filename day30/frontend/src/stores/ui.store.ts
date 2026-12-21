import {create} from 'zustand';
import {persist,createJSONStorage} from 'zustand/middleware';
import {uiStorageSchema} from '@/lib/schemas';
import {createValidatedStorage} from '@/lib/safe-storage';

interface UiState {
  compactMode:boolean;
  lastSearch:string;
  toggleCompact:()=>void;
  setLastSearch:(q:string)=>void;
}

const uiStorage=createValidatedStorage(uiStorageSchema);

export const useUiStore=create<UiState>()(
  persist(
    (set)=>({
      compactMode:false,
      lastSearch:'',
      toggleCompact:()=>set((s)=>({compactMode:!s.compactMode})),
      setLastSearch:(q)=>set({lastSearch:typeof q==='string'?q.slice(0,100):''}),
    }),
    {
      name:'buildtrack_d30_ui',
      storage:createJSONStorage(()=>uiStorage),
    },
  ),
);
