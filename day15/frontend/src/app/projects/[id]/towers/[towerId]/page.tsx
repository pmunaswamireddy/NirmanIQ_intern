'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, getAuth } from '../../../../../lib/api';
import { Badge, Button, Card, Input, Progress, TopBar } from '../../../../../components/ui';

export default function TowerDetailPage() {
  const { id, towerId } = useParams<{ id: string; towerId: string }>();
  const router = useRouter();
  const [tower, setTower] = useState<any>(null);
  const [selectedFloorId, setSelectedFloorId] = useState('');
  const [pct, setPct] = useState('100');
  const [role, setRole] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  async function loadTower() {
    try {
      const data = await api.getTower(towerId);
      setTower(data);
      if (data.floors?.length && !selectedFloorId) {
        setSelectedFloorId(data.floors[0].id);
      }
    } catch (err: any) {
      setError(err.message);
    }
  }

  useEffect(() => {
    const { token, user } = getAuth();
    if (!token) {
      router.replace('/login');
      return;
    }
    setRole(user?.role || '');
    loadTower();
  }, [towerId]);

  async function handleUpdateProgress(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await api.updateFloorProgress(selectedFloorId, Number(pct));
      setMsg('Floor progress updated!');
      loadTower();
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (!tower) {
    return <div className="p-8 text-center text-xs text-slate-400">{error || 'Loading tower...'}</div>;
  }

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
        <div>
          <Link href={`/projects/${id}`} className="text-xs text-blue-400 hover:underline">
            &larr; Back to {tower.project?.name || 'Project'}
          </Link>
          <h1 className="text-xl font-bold text-white mt-1">{tower.name} &mdash; Floor-by-Floor Progress</h1>
        </div>

        {(role === 'SE' || role === 'PM') && (
          <Card>
            <h2 className="text-xs font-bold text-slate-300 uppercase mb-3">Update Floor Progress ({role})</h2>
            <form onSubmit={handleUpdateProgress} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Floor</label>
                <select
                  value={selectedFloorId}
                  onChange={(e) => setSelectedFloorId(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                >
                  {(tower.floors || []).map((f: any) => (
                    <option key={f.id} value={f.id}>Floor {f.floorNumber} ({Number(f.completionPercentage)}%)</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Completion % (0-100)</label>
                <Input type="number" min={0} max={100} value={pct} onChange={(e) => setPct(e.target.value)} required />
              </div>
              <Button type="submit">Save Progress</Button>
            </form>
            {msg && <p className="text-xs text-emerald-400 mt-2">{msg}</p>}
            {error && <p className="text-xs text-rose-400 mt-2">{error}</p>}
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(tower.floors || []).map((f: any) => {
            const val = Number(f.completionPercentage);
            return (
              <Card key={f.id} className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">Floor {f.floorNumber}</span>
                  <Badge tone={f.status === 'COMPLETED' ? 'green' : f.status === 'IN_PROGRESS' ? 'blue' : 'amber'}>
                    {f.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-3">
                  <Progress value={val} />
                  <span className="text-xs font-mono text-slate-300 w-10 text-right">{val}%</span>
                </div>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
