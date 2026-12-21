import {describe,it,expect,beforeEach,vi,afterEach} from 'vitest';
import {apiRequest,ApiError} from '@/lib/api-client';
import {useAuthStore} from '@/stores/auth.store';

describe('apiRequest client',()=>{
  beforeEach(()=>{
    useAuthStore.getState().logout();
  });

  afterEach(()=>{
    vi.restoreAllMocks();
  });

  it('unwraps { data, meta } envelope cleanly',async ()=>{
    vi.spyOn(globalThis,'fetch').mockResolvedValue(
      new Response(JSON.stringify({data:{ok:true},meta:{timestamp:'now'}}),{status:200}),
    );
    const res=await apiRequest<{ok:boolean}>('/health');
    expect(res).toEqual({ok:true});
  });

  it('retries once after 401 by refreshing token',async ()=>{
    useAuthStore.getState().setSession(
      {id:'u1',name:'Priya',email:'se@example.com',role:'SE'},
      'expired-access-123',
      'valid-refresh-12345',
    );

    const fetchMock=vi.spyOn(globalThis,'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({message:'Expired'}),{status:401}))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        data:{
          accessToken:'fresh-access-12345',
          refreshToken:'fresh-refresh-12345',
          user:{id:'u1',name:'Priya',email:'se@example.com',role:'SE'},
        },
      }),{status:200}))
      .mockResolvedValueOnce(new Response(JSON.stringify({data:{items:['p1']}}),{status:200}));

    const out=await apiRequest<{items:string[]}>('/projects');
    expect(out.items).toEqual(['p1']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(useAuthStore.getState().accessToken).toBe('fresh-access-12345');
  });

  it('handles malformed non-JSON error responses without crashing',async ()=>{
    vi.spyOn(globalThis,'fetch').mockResolvedValue(
      new Response('<html>502 Bad Gateway</html>',{status:502}),
    );
    await expect(apiRequest('/projects',{silentError:true})).rejects.toThrow(ApiError);
  });
});
