'use client';
import React,{useState} from 'react';
import {useRouter} from 'next/navigation';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {loginSchema,registerSchema,LoginFormValues,RegisterFormValues,AuthUser} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {Card} from '@/components/ui';

interface AuthResponse {
  accessToken:string;
  refreshToken:string;
  user:AuthUser;
}

export default function LoginPage(){
  const router=useRouter();
  const setSession=useAuthStore((s)=>s.setSession);
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [serverError,setServerError]=useState('');

  const loginForm=useForm<LoginFormValues>({
    resolver:zodResolver(loginSchema),
    defaultValues:{email:'',password:''},
  });

  const regForm=useForm<RegisterFormValues>({
    resolver:zodResolver(registerSchema),
    defaultValues:{name:'',email:'',password:'',role:'SE'},
  });

  const onLogin=async (values:LoginFormValues)=>{
    setServerError('');
    try{
      const data=await apiRequest<AuthResponse>('/auth/login',{method:'POST',body:values,skipAuthRetry:true});
      setSession(data.user,data.accessToken,data.refreshToken);
      toast.success(`Welcome back, ${data.user.name}`);
      router.push('/dashboard');
    }catch(e){
      setServerError(e instanceof ApiError?e.message:'Login failed');
    }
  };

  const onRegister=async (values:RegisterFormValues)=>{
    setServerError('');
    try{
      const data=await apiRequest<AuthResponse>('/auth/register',{method:'POST',body:values,skipAuthRetry:true});
      setSession(data.user,data.accessToken,data.refreshToken);
      toast.success(`Account created (${data.user.role})`);
      router.push('/dashboard');
    }catch(e){
      setServerError(e instanceof ApiError?e.message:'Registration failed');
    }
  };

  const fillDemo=(email:string)=>{
    setMode('login');
    loginForm.setValue('email',email);
    loginForm.setValue('password','Password123!');
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500 text-lg font-black text-slate-950">
            BT
          </div>
          <h1 className="text-2xl font-bold text-white">BuildTrack</h1>
          <p className="mt-1 text-sm text-slate-400">Construction Progress Tracker — Secure Portal</p>
        </div>

        <Card>
          <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-950 p-1">
            <button
              type="button"
              onClick={()=>{setMode('login');setServerError('');}}
              className={`rounded-md py-1.5 text-sm font-medium ${mode==='login'?'bg-slate-800 text-white':'text-slate-400'}`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={()=>{setMode('register');setServerError('');}}
              className={`rounded-md py-1.5 text-sm font-medium ${mode==='register'?'bg-slate-800 text-white':'text-slate-400'}`}
            >
              Register
            </button>
          </div>

          {serverError&&(
            <div role="alert" className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {serverError}
            </div>
          )}

          {mode==='login'?(
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="mb-1 block text-xs text-slate-300">Email</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...loginForm.register('email')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                {loginForm.formState.errors.email&&(
                  <p className="mt-1 text-xs text-rose-400">{loginForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1 block text-xs text-slate-300">Password</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...loginForm.register('password')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                {loginForm.formState.errors.password&&(
                  <p className="mt-1 text-xs text-rose-400">{loginForm.formState.errors.password.message}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full rounded-lg bg-sky-500 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              >
                {loginForm.formState.isSubmitting?'Signing in...':'Sign in'}
              </button>
            </form>
          ):(
            <form onSubmit={regForm.handleSubmit(onRegister)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="reg-name" className="mb-1 block text-xs text-slate-300">Full Name</label>
                <input
                  id="reg-name"
                  type="text"
                  {...regForm.register('name')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                {regForm.formState.errors.name&&(
                  <p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.name.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="reg-email" className="mb-1 block text-xs text-slate-300">Email</label>
                <input
                  id="reg-email"
                  type="email"
                  {...regForm.register('email')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                {regForm.formState.errors.email&&(
                  <p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="reg-password" className="mb-1 block text-xs text-slate-300">Password</label>
                <input
                  id="reg-password"
                  type="password"
                  {...regForm.register('password')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
                />
                {regForm.formState.errors.password&&(
                  <p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.password.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="reg-role" className="mb-1 block text-xs text-slate-300">Role</label>
                <select
                  id="reg-role"
                  {...regForm.register('role')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="SE">Site Engineer (SE)</option>
                  <option value="PE">Project Engineer (PE)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={regForm.formState.isSubmitting}
                className="w-full rounded-lg bg-sky-500 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
              >
                {regForm.formState.isSubmitting?'Creating...':'Create Account'}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-800 pt-4">
            <p className="mb-2 text-[11px] uppercase tracking-wider text-slate-500">Demo Accounts</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={()=>fillDemo('pm@example.com')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:border-sky-500"
              >
                Fill PM (Alex)
              </button>
              <button
                type="button"
                onClick={()=>fillDemo('se@example.com')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300 hover:border-emerald-500"
              >
                Fill SE (Priya)
              </button>
            </div>
          </div>
        </Card>
      </div>
    </main>
  );
}
