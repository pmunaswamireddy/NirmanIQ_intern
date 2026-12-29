'use client';
import React from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {toast} from 'sonner';
import {apiRequest,ApiError} from '@/lib/api-client';
import {changePasswordSchema,ChangePasswordValues,ALL_ROLES,ROLE_RANK,AuthUser} from '@/lib/schemas';
import {useAuthStore} from '@/stores/auth.store';
import {AuthGate} from '@/components/AuthGate';
import {Card,Badge} from '@/components/ui';

export default function ProfilePage(){
  const user=useAuthStore((s)=>s.user);
  const setSession=useAuthStore((s)=>s.setSession);

  const form=useForm<ChangePasswordValues>({
    resolver:zodResolver(changePasswordSchema),
    defaultValues:{currentPassword:'',newPassword:''},
  });

  const onSubmit=async (values:ChangePasswordValues)=>{
    try{
      const data=await apiRequest<{accessToken:string;refreshToken:string;user:AuthUser}>(
        '/auth/change-password',
        {method:'POST',body:values},
      );
      setSession(data.user,data.accessToken,data.refreshToken);
      form.reset();
      toast.success('Password updated & session rotated');
    }catch(e){
      toast.error(e instanceof ApiError?e.message:'Failed to change password');
    }
  };

  return (
    <AuthGate>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-white">Account & Security</h1>
        <p className="text-xs text-slate-400">Manage your password and view hierarchical RBAC permissions</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">{user?.name}</h2>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
            {user&&<Badge label={user.role} tone={user.role==='SA'?'purple':user.role==='PM'?'sky':'emerald'} />}
          </div>

          <h3 className="mb-3 text-sm font-semibold text-slate-200">Change Password</h3>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-3" noValidate>
            <div>
              <label htmlFor="cur-pass" className="mb-1 block text-xs text-slate-400">Current Password</label>
              <input id="cur-pass" type="password" {...form.register('currentPassword')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
            </div>
            <div>
              <label htmlFor="new-pass" className="mb-1 block text-xs text-slate-400">New Password (8+ chars)</label>
              <input id="new-pass" type="password" {...form.register('newPassword')} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white" />
              {form.formState.errors.newPassword&&(
                <p className="mt-1 text-xs text-rose-400">{form.formState.errors.newPassword.message}</p>
              )}
            </div>
            <button type="submit" disabled={form.formState.isSubmitting} className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50">
              Update Password
            </button>
          </form>
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-white">Role Hierarchy Matrix</h2>
          <p className="mb-4 text-xs text-slate-400">Higher-rank roles inherit permissions of every lower role automatically.</p>
          <ul className="space-y-2 text-xs">
            {ALL_ROLES.map((r)=>{
              const active=user?.role===r;
              const desc=
                r==='SA'?'Full platform control, user provisioning, settings, maintenance mode'
                :r==='PM'?'Create/edit/delete projects, towers & issues'
                :'View dashboard, update floor progress, upload evidence, log snags & comments';
              return (
                <li
                  key={r}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                    active?'border-sky-500/50 bg-sky-950/30':'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div>
                    <span className="font-semibold text-white">{r}</span>
                    <span className="ml-2 text-slate-400">(rank {ROLE_RANK[r]})</span>
                    <p className="mt-0.5 text-[11px] text-slate-500">{desc}</p>
                  </div>
                  {active&&<Badge label="You" tone="sky" />}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </AuthGate>
  );
}
