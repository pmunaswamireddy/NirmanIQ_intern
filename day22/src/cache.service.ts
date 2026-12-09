import {Injectable} from '@nestjs/common';

interface CacheEntry<T> {
  value:T;
  expiresAt:number;
}

// TTL cache matching Redis cache-manager semantics (5-min default TTL)
@Injectable()
export class DashboardCacheService {
  private store=new Map<string,CacheEntry<unknown>>();
  public readonly defaultTtlMs=5*60*1000;

  get<T>(key:string):T|null{
    const entry=this.store.get(key);
    if(!entry) return null;
    if(Date.now()>entry.expiresAt){
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key:string,value:T,ttlMs:number=this.defaultTtlMs){
    this.store.set(key,{value,expiresAt:Date.now()+ttlMs});
  }

  del(key:string){
    this.store.delete(key);
  }

  invalidatePrefix(prefix:string){
    for(const k of this.store.keys()){
      if(k.startsWith(prefix)) this.store.delete(k);
    }
  }
}
