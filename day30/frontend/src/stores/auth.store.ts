import {create} from 'zustand';
import {persist,createJSONStorage} from 'zustand/middleware';
import {AuthUser,authStorageSchema,authUserSchema} from '@/lib/schemas';
import {createValidatedStorage,safeRemove} from '@/lib/safe-storage';

export const AUTH_STORAGE_KEY='buildtrack_d30_auth';

interface AuthState {
  user:AuthUser|null;
  accessToken:string|null;
  refreshToken:string|null;
  tamperRecovered:boolean;
  setSession:(user:AuthUser,accessToken:string,refreshToken:string)=>void;
  setServerUser:(user:AuthUser)=>void;
  clearTamperFlag:()=>void;
  logout:()=>void;
}

let tamperFlagOnBoot=false;
let storeApi:{setState:(partial:Partial<AuthState>)=>void}|null=null;

const storage=createValidatedStorage(authStorageSchema,()=>{
  // Avoid TDZ if getItem fires synchronously during store boot
  if(storeApi) storeApi.setState({tamperRecovered:true});
  else tamperFlagOnBoot=true;
});

export const useAuthStore=create<AuthState>()(
  persist(
    (set)=>({
      user:null,
      accessToken:null,
      refreshToken:null,
      tamperRecovered:tamperFlagOnBoot,
      setSession:(user,accessToken,refreshToken)=>{
        const valid=authUserSchema.safeParse(user);
        if(!valid.success){
          safeRemove(AUTH_STORAGE_KEY);
          set({user:null,accessToken:null,refreshToken:null,tamperRecovered:true});
          return;
        }
        set({user:valid.data,accessToken,refreshToken,tamperRecovered:false});
      },
      setServerUser:(user)=>{
        const valid=authUserSchema.safeParse(user);
        if(!valid.success) return;
        set({user:valid.data});
      },
      clearTamperFlag:()=>set({tamperRecovered:false}),
      logout:()=>{
        safeRemove(AUTH_STORAGE_KEY);
        set({user:null,accessToken:null,refreshToken:null});
      },
    }),
    {
      name:AUTH_STORAGE_KEY,
      storage:createJSONStorage(()=>storage),
      partialize:(s)=>({
        user:s.user,
        accessToken:s.accessToken,
        refreshToken:s.refreshToken,
      }),
    },
  ),
);

storeApi=useAuthStore;
