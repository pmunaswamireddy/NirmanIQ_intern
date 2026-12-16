import {create} from 'zustand';
import {persist} from 'zustand/middleware';

export interface AuthUser {
  id:string;
  name:string;
  email:string;
  role:'PM'|'SE';
}

interface AuthState {
  accessToken:string|null;
  refreshToken:string|null;
  user:AuthUser|null;
  isAuthenticated:boolean;
  login:(accessToken:string,refreshToken:string,user:AuthUser)=>void;
  setAccessToken:(accessToken:string)=>void;
  logout:()=>void;
}

export const useAuthStore=create<AuthState>()(
  persist(
    (set)=>({
      accessToken:null,
      refreshToken:null,
      user:null,
      isAuthenticated:false,
      login:(accessToken,refreshToken,user)=>set({accessToken,refreshToken,user,isAuthenticated:true}),
      setAccessToken:(accessToken)=>set({accessToken}),
      logout:()=>set({accessToken:null,refreshToken:null,user:null,isAuthenticated:false}),
    }),
    {name:'buildtrack-day26-auth'},
  ),
);
