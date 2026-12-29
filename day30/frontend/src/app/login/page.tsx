'use client';
import React,{useEffect,useState} from 'react';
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

interface PublicConfig {
  needsSetup?:boolean;
  demoMode?:boolean;
  maintenanceMode:boolean;
  maintenanceMessage:string;
  allowSelfRegistration:boolean;
}

const MINI_TOWERS=[
  {name:'A',bars:[100,100,80,60]},
  {name:'B',bars:[100,50,25,0]},
  {name:'C',bars:[40,20,0,0]},
  {name:'D',bars:[75,50,25,0]},
  {name:'E',bars:[100,100,100,100]},
];

export default function LoginPage(){
  const router=useRouter();
  const setSession=useAuthStore((s)=>s.setSession);
  const [mode,setMode]=useState<'login'|'register'>('login');
  const [serverError,setServerError]=useState('');
  const [pubCfg,setPubCfg]=useState<PublicConfig|null>(null);

  useEffect(()=>{
    apiRequest<PublicConfig>('/auth/public-config',{silentError:true})
      .then((c)=>{if(c) setPubCfg(c);})
      .catch(()=>{/* ignore */});
  },[]);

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
      router.push(data.user.role==='SA'?'/admin':'/dashboard');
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

  const onSetup=async (values:RegisterFormValues)=>{
    setServerError('');
    try{
      const data=await apiRequest<AuthResponse>('/auth/setup',{
        method:'POST',
        body:{name:values.name,email:values.email,password:values.password},
        skipAuthRetry:true,
      });
      setSession(data.user,data.accessToken,data.refreshToken);
      toast.success('Super Admin account created');
      router.push('/admin');
    }catch(e){
      setServerError(e instanceof ApiError?e.message:'Setup failed');
    }
  };

  const fillDemo=(email:string)=>{
    setMode('login');
    setServerError('');
    loginForm.setValue('email',email);
    loginForm.setValue('password','Password123!');
  };

  const needsSetup=Boolean(pubCfg?.needsSetup);
  const showDemoButtons=Boolean(pubCfg?.demoMode)&&!needsSetup;
  const regEnabled=pubCfg?pubCfg.allowSelfRegistration:true;

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-4 py-6 lg:grid-cols-12">
      {/* Architectural Studio Showcase Panel */}
      <section className="hidden lg:col-span-6 lg:block bt-animate-in">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-amber-300">
          <span className="h-2 w-2 rounded-full bg-teal-400 bt-live-dot" />
          BuildTrack Field OS • v2
        </div>
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
          Structural intelligence for every floor, tower, and crew.
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-400">
          Real-time SSE telemetry, snag tracking, resumable site evidence uploads, and a Super Admin control deck built for modern construction teams.
        </p>

        {/* Mini portfolio blueprint illustration (matches seeded 5-tower demo structure) */}
        <div className="bt-panel bt-blueprint-frame mt-6 p-5">
          <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span className="uppercase tracking-widest text-sky-400">Sample Tower Elevation</span>
            <span>5 Towers • 20 Floors</span>
          </div>
          <div className="grid grid-cols-5 items-end gap-3">
            {MINI_TOWERS.map((t)=>(
              <div key={t.name} className="flex flex-col items-center gap-1.5">
                <div className="flex w-full flex-col-reverse gap-1">
                  {t.bars.map((pct,i)=>(
                    <div key={i} className="h-4 w-full overflow-hidden rounded border border-white/10 bg-slate-900">
                      <div
                        className={`h-full ${pct>=100?'bg-teal-500/80':pct>=60?'bg-sky-500/75':pct>=25?'bg-amber-500/75':'bg-rose-500/70'}`}
                        style={{width:`${pct}%`}}
                      />
                    </div>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-slate-400">T-{t.name}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3 font-mono text-[10px] text-slate-400">
            <span className="rounded border border-white/10 px-2 py-0.5">bcryptjs</span>
            <span className="rounded border border-white/10 px-2 py-0.5">JWT + RBAC</span>
            <span className="rounded border border-white/10 px-2 py-0.5">Live SSE</span>
            <span className="rounded border border-white/10 px-2 py-0.5">Zod Safe-Storage</span>
          </div>
        </div>
      </section>

      {/* Sign-in / Register Card */}
      <section className="mx-auto w-full max-w-md lg:col-span-6 bt-animate-in">
        <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-gradient-to-br from-amber-400 to-amber-600 text-sm font-black text-slate-950">
            BT
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">BuildTrack</h1>
            <p className="font-mono text-[10px] uppercase tracking-widest text-amber-400">Field OS</p>
          </div>
        </div>

        {pubCfg?.maintenanceMode&&(
          <div role="status" className="mb-4 rounded-xl border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-xs text-amber-200">
            {pubCfg.maintenanceMessage||'Platform is currently in maintenance mode.'}
          </div>
        )}

        <Card>
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white">
                {needsSetup?'Initial Super Admin Setup':mode==='login'?'Sign in to workspace':'Create engineer account'}
              </h2>
              <p className="text-xs text-slate-400">
                {needsSetup
                  ?'No accounts exist yet — create your first Super Admin saved directly to PostgreSQL.'
                  :'Verified against server JWT & RBAC policy'}
              </p>
            </div>
          </div>

          {!needsSetup&&(
            <div className="mb-5 grid grid-cols-2 rounded-lg border border-white/10 bg-slate-950 p-1">
              <button
                type="button"
                onClick={()=>{setMode('login');setServerError('');}}
                className={`rounded-md py-1.5 text-sm font-medium transition ${mode==='login'?'bg-amber-500 text-slate-950 font-semibold':'text-slate-400 hover:text-white'}`}
              >
                Sign in
              </button>
              <button
                type="button"
                disabled={!regEnabled}
                onClick={()=>{setMode('register');setServerError('');}}
                className={`rounded-md py-1.5 text-sm font-medium transition disabled:opacity-40 ${mode==='register'?'bg-amber-500 text-slate-950 font-semibold':'text-slate-400 hover:text-white'}`}
              >
                Register
              </button>
            </div>
          )}

          {serverError&&(
            <div role="alert" className="mb-4 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
              {serverError}
            </div>
          )}

          {needsSetup?(
            <form onSubmit={regForm.handleSubmit(onSetup)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="setup-name" className="mb-1 block text-xs text-slate-300">Super Admin Full Name</label>
                <input id="setup-name" type="text" {...regForm.register('name')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-400" />
                {regForm.formState.errors.name&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="setup-email" className="mb-1 block text-xs text-slate-300">Work Email</label>
                <input id="setup-email" type="email" {...regForm.register('email')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-400" />
                {regForm.formState.errors.email&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="setup-password" className="mb-1 block text-xs text-slate-300">Password (8+ characters)</label>
                <input id="setup-password" type="password" {...regForm.register('password')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-purple-400" />
                {regForm.formState.errors.password&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.password.message}</p>}
              </div>
              <button type="submit" disabled={regForm.formState.isSubmitting} className="w-full rounded-lg bg-purple-500 py-2.5 text-sm font-bold text-white hover:bg-purple-400 disabled:opacity-50">
                {regForm.formState.isSubmitting?'Creating Super Admin...':'Create Super Admin & Enter'}
              </button>
            </form>
          ):mode==='login'?(
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="login-email" className="mb-1 block text-xs font-medium text-slate-300">Work Email</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  {...loginForm.register('email')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400"
                />
                {loginForm.formState.errors.email&&(
                  <p className="mt-1 text-xs text-rose-400">{loginForm.formState.errors.email.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter password"
                  {...loginForm.register('password')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-amber-400"
                />
                {loginForm.formState.errors.password&&(
                  <p className="mt-1 text-xs text-rose-400">{loginForm.formState.errors.password.message}</p>
                )}
              </div>
              <button
                type="submit"
                disabled={loginForm.formState.isSubmitting}
                className="w-full rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:from-amber-300 hover:to-amber-400 disabled:opacity-50"
              >
                {loginForm.formState.isSubmitting?'Authenticating...':'Enter Command Deck'}
              </button>
            </form>
          ):(
            <form onSubmit={regForm.handleSubmit(onRegister)} className="space-y-4" noValidate>
              <div>
                <label htmlFor="reg-name" className="mb-1 block text-xs text-slate-300">Full Name</label>
                <input id="reg-name" type="text" {...regForm.register('name')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400" />
                {regForm.formState.errors.name&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-email" className="mb-1 block text-xs text-slate-300">Email</label>
                <input id="reg-email" type="email" {...regForm.register('email')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400" />
                {regForm.formState.errors.email&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-password" className="mb-1 block text-xs text-slate-300">Password</label>
                <input id="reg-password" type="password" {...regForm.register('password')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400" />
                {regForm.formState.errors.password&&<p className="mt-1 text-xs text-rose-400">{regForm.formState.errors.password.message}</p>}
              </div>
              <div>
                <label htmlFor="reg-role" className="mb-1 block text-xs text-slate-300">Role</label>
                <select id="reg-role" {...regForm.register('role')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white">
                  <option value="SE">Site Engineer (SE)</option>
                  <option value="PE">Project Engineer (PE)</option>
                </select>
              </div>
              <button type="submit" disabled={regForm.formState.isSubmitting} className="w-full rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50">
                {regForm.formState.isSubmitting?'Creating...':'Create Account'}
              </button>
            </form>
          )}

          {showDemoButtons&&(
            <div className="mt-6 border-t border-white/10 pt-4">
              <p className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-slate-500">Local Demo Mode — Quick Fill</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={()=>fillDemo('sa@example.com')}
                  className="rounded-lg border border-purple-500/40 bg-purple-950/25 px-3 py-2 text-left transition hover:border-purple-400"
                >
                  <p className="text-xs font-semibold text-purple-200">Super Admin</p>
                  <p className="font-mono text-[10px] text-purple-300/70">SA • Full</p>
                </button>
                <button
                  type="button"
                  onClick={()=>fillDemo('pm@example.com')}
                  className="rounded-lg border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-left transition hover:border-amber-400"
                >
                  <p className="text-xs font-semibold text-amber-200">PM (Alex)</p>
                  <p className="font-mono text-[10px] text-amber-300/70">PM • Manage</p>
                </button>
                <button
                  type="button"
                  onClick={()=>fillDemo('se@example.com')}
                  className="rounded-lg border border-teal-500/40 bg-teal-950/25 px-3 py-2 text-left transition hover:border-teal-400"
                >
                  <p className="text-xs font-semibold text-teal-200">SE (Priya)</p>
                  <p className="font-mono text-[10px] text-teal-300/70">SE • Field</p>
                </button>
              </div>
            </div>
          )}
          {!needsSetup&&!regEnabled&&(
            <p className="mt-4 text-center text-[11px] text-amber-300">Self-registration is currently disabled by Super Admin.</p>
          )}
        </Card>
      </section>
    </main>
  );
}
