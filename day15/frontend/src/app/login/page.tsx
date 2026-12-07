'use client';
import React,{useState} from 'react';
import {useRouter} from 'next/navigation';
import {api,saveAuth} from '../../lib/api';
import {Button,Card,Input} from '../../components/ui';

export default function LoginPage(){
  const router=useRouter();
  const [email,setEmail]=useState('pm@example.com');
  const [password,setPassword]=useState('Password123!');
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);

  const handleLogin=async(e:React.FormEvent)=>{
    e.preventDefault();
    setError('');
    setLoading(true);
    try{
      const res=await api.login(email,password);
      saveAuth(res.accessToken,res.user);
      router.push('/projects');
    }catch(err:any){
      setError(err.message||'Login failed');
    }finally{
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-lg font-bold text-white">Tower Progress Tracker</h1>
          <p className="text-xs text-slate-400">Sign in as Project Manager (PM) or Site Engineer (SE)</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="secondary" onClick={()=>{setEmail('pm@example.com');setPassword('Password123!');}}>
            Fill PM Demo
          </Button>
          <Button type="button" variant="secondary" onClick={()=>{setEmail('se@example.com');setPassword('Password123!');}}>
            Fill SE Demo
          </Button>
        </div>

        <form onSubmit={handleLogin} className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Email</label>
            <Input type="email" value={email} onChange={(e)=>setEmail(e.target.value)} required />
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Password</label>
            <Input type="password" value={password} onChange={(e)=>setPassword(e.target.value)} required />
          </div>
          {error&&<p className="text-rose-400">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full py-2">
            {loading?'Signing in...':'Sign In'}
          </Button>
        </form>
      </Card>
    </main>
  );
}
