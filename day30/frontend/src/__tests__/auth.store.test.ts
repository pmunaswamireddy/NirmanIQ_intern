import {describe,it,expect,beforeEach} from 'vitest';
import {useAuthStore} from '@/stores/auth.store';

describe('useAuthStore',()=>{
  beforeEach(()=>{
    window.localStorage.clear();
    useAuthStore.getState().logout();
    useAuthStore.getState().clearTamperFlag();
  });

  it('stores valid session and lets server overwrite role',()=>{
    useAuthStore.getState().setSession(
      {id:'u1',name:'Priya SE',email:'se@example.com',role:'SE'},
      'access-token-12345',
      'refresh-token-12345',
    );
    expect(useAuthStore.getState().user?.role).toBe('SE');

    // Simulate DevTools trying to elevate role, then server /auth/me overwriting it
    useAuthStore.setState({user:{id:'u1',name:'Priya SE',email:'se@example.com',role:'PM'}});
    useAuthStore.getState().setServerUser({id:'u1',name:'Priya SE',email:'se@example.com',role:'SE'});
    expect(useAuthStore.getState().user?.role).toBe('SE');
  });

  it('rejects invalid user object passed to setSession',()=>{
    useAuthStore.getState().setSession(
      {id:'u1',name:'Bad',email:'not-an-email',role:'HACKER' as never},
      'access-token-12345',
      'refresh-token-12345',
    );
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().tamperRecovered).toBe(true);
  });
});
