import {z} from 'zod';
import type {StateStorage} from 'zustand/middleware';

// Never let corrupted localStorage JSON or DevTools tampering crash hydration
function getStorage():Storage|null{
  if(typeof window==='undefined') return null;
  try{
    return window.localStorage;
  }catch(e){
    return null;
  }
}

export function safeRemove(key:string):void{
  const storage=getStorage();
  if(!storage) return;
  try{
    storage.removeItem(key);
  }catch(e){
    // ignore storage access errors in restricted browsers
  }
}

export function safeGetRaw(key:string):string|null{
  const storage=getStorage();
  if(!storage) return null;
  try{
    return storage.getItem(key);
  }catch(e){
    return null;
  }
}

export function safeSetRaw(key:string,value:string):boolean{
  const storage=getStorage();
  if(!storage) return false;
  try{
    storage.setItem(key,value);
    return true;
  }catch(e){
    return false;
  }
}

export function safeGetJson<T>(key:string,schema:z.ZodType<T>,fallback:T):T{
  const raw=safeGetRaw(key);
  if(raw===null) return fallback;
  try{
    const parsed=JSON.parse(raw);
    const result=schema.safeParse(parsed);
    if(!result.success){
      safeRemove(key);
      return fallback;
    }
    return result.data;
  }catch(e){
    safeRemove(key);
    return fallback;
  }
}

export function safeSetJson(key:string,value:unknown):boolean{
  try{
    return safeSetRaw(key,JSON.stringify(value));
  }catch(e){
    return false;
  }
}

// Creates a Zustand StateStorage that validates every persisted blob with Zod
export function createValidatedStorage<T>(schema:z.ZodType<T>,onTamper?:(key:string)=>void):StateStorage{
  return {
    getItem:(name:string):string|null=>{
      const raw=safeGetRaw(name);
      if(raw===null) return null;
      try{
        const parsed=JSON.parse(raw);
        const res=schema.safeParse(parsed);
        if(!res.success){
          safeRemove(name);
          onTamper?.(name);
          return null;
        }
        return JSON.stringify(res.data);
      }catch(e){
        safeRemove(name);
        onTamper?.(name);
        return null;
      }
    },
    setItem:(name:string,value:string):void=>{
      try{
        const parsed=JSON.parse(value);
        const res=schema.safeParse(parsed);
        if(res.success){
          safeSetRaw(name,JSON.stringify(res.data));
        }
      }catch(e){
        // never persist corrupted state
      }
    },
    removeItem:(name:string):void=>{
      safeRemove(name);
    },
  };
}
