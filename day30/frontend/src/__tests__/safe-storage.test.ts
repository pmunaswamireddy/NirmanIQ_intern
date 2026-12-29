import {describe,it,expect,beforeEach,vi} from 'vitest';
import {safeGetJson,safeSetJson,createValidatedStorage} from '@/lib/safe-storage';
import {authStorageSchema,uiStorageSchema} from '@/lib/schemas';

describe('safe-storage tamper protection',()=>{
  beforeEach(()=>{
    window.localStorage.clear();
  });

  it('recovers cleanly from malformed JSON pasted in DevTools console',()=>{
    const onTamper=vi.fn();
    const store=createValidatedStorage(authStorageSchema,onTamper);
    window.localStorage.setItem('buildtrack_d30_auth','{"user":broken json');

    const result=store.getItem('buildtrack_d30_auth');
    expect(result).toBeNull();
    expect(onTamper).toHaveBeenCalledWith('buildtrack_d30_auth');
    expect(window.localStorage.getItem('buildtrack_d30_auth')).toBeNull();
  });

  it('wipes tampered fake roles and wrong value types',()=>{
    const store=createValidatedStorage(authStorageSchema);
    window.localStorage.setItem('buildtrack_d30_auth',JSON.stringify({
      state:{user:{id:'1',name:'Eve',email:'eve@example.com',role:'HACKER'},accessToken:'abcdefghij12345',refreshToken:null},
    }));
    expect(store.getItem('buildtrack_d30_auth')).toBeNull();
    expect(window.localStorage.getItem('buildtrack_d30_auth')).toBeNull();

    window.localStorage.setItem('buildtrack_d30_auth',JSON.stringify({
      state:{user:{role:12345},accessToken:null,refreshToken:null},
    }));
    expect(store.getItem('buildtrack_d30_auth')).toBeNull();

    // Reject tokens containing spaces or CRLF (header-injection tampering)
    window.localStorage.setItem('buildtrack_d30_auth',JSON.stringify({
      state:{user:{id:'1',name:'Eve',email:'eve@example.com',role:'SE'},accessToken:'bad token\r\nX-Evil:1',refreshToken:null},
    }));
    expect(store.getItem('buildtrack_d30_auth')).toBeNull();
  });

  it('returns fallback from safeGetJson and survives QuotaExceededError',()=>{
    window.localStorage.setItem('bad','{not-json');
    expect(safeGetJson('bad',authStorageSchema,{state:{user:null,accessToken:null,refreshToken:null}}))
      .toEqual({state:{user:null,accessToken:null,refreshToken:null}});

    const spy=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{
      throw new Error('QuotaExceededError');
    });
    expect(safeSetJson('any',{ok:true})).toBe(false);
    spy.mockRestore();
  });

  it('rejects oversized lastSearch and token payloads in localStorage',()=>{
    const uiStore=createValidatedStorage(uiStorageSchema);
    window.localStorage.setItem('buildtrack_d30_ui',JSON.stringify({
      state:{compactMode:false,lastSearch:'x'.repeat(500),theme:'dark'},
    }));
    expect(uiStore.getItem('buildtrack_d30_ui')).toBeNull();

    const authStore=createValidatedStorage(authStorageSchema);
    window.localStorage.setItem('buildtrack_d30_auth',JSON.stringify({
      state:{
        user:{id:'u1',name:'Alex',email:'pm@example.com',role:'PM'},
        accessToken:'a'.repeat(3000),
        refreshToken:null,
      },
    }));
    expect(authStore.getItem('buildtrack_d30_auth')).toBeNull();
  });
});
