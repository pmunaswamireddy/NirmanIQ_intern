import {useEffect} from 'react';

export interface ShortcutTarget {
  tagName?:string;
  isContentEditable?:boolean;
}

export const isTypingTarget=(target:ShortcutTarget|null):boolean=>{
  if(!target) return false;
  const tag=(target.tagName||'').toUpperCase();
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT') return true;
  return Boolean(target.isContentEditable);
};

interface ShortcutHandlers {
  onSearch:()=>void;
  onNewProject:()=>void;
  onEscape:()=>void;
}

export const useKeyboardShortcuts=({onSearch,onNewProject,onEscape}:ShortcutHandlers)=>{
  useEffect(()=>{
    const handleKeyDown=(e:KeyboardEvent)=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        onSearch();
        return;
      }
      if(e.key==='Escape'){
        onEscape();
        return;
      }
      if(e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
        if(!isTypingTarget(e.target as ShortcutTarget)){
          e.preventDefault();
          onNewProject();
        }
      }
    };
    window.addEventListener('keydown',handleKeyDown);
    return ()=>window.removeEventListener('keydown',handleKeyDown);
  },[onSearch,onNewProject,onEscape]);
};
