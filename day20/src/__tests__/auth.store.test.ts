import {describe,it,expect,beforeEach} from 'vitest';
import {useAuthStore} from '../stores/auth.store';

describe('useAuthStore',()=>{
  beforeEach(()=>{
    localStorage.clear();
    useAuthStore.getState().logout();
  });

  it('should set user, token, and persist to localStorage when login is called',()=>{
    const mockUser={id:'u1',name:'Alex Dev',email:'intern@example.com',role:'PM' as const};
    useAuthStore.getState().login(mockUser,'jwt-token-123');

    const state=useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.token).toBe('jwt-token-123');
    expect(state.user?.email).toBe('intern@example.com');

    const stored=JSON.parse(localStorage.getItem('buildtrack-auth')||'{}');
    expect(stored.state.token).toBe('jwt-token-123');
    expect(stored.state.isAuthenticated).toBe(true);
  });

  it('should clear user and token when logout is called',()=>{
    const mockUser={id:'u1',name:'Alex Dev',email:'intern@example.com',role:'SE' as const};
    useAuthStore.getState().login(mockUser,'jwt-token-123');
    useAuthStore.getState().logout();

    const state=useAuthStore.getState();
    expect(state.isAuthenticated).toBe(false);
    expect(state.token).toBeNull();
    expect(state.user).toBeNull();
  });
});
