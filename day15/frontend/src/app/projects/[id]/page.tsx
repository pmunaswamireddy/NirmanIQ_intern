'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, getAuth } from '../../../lib/api';
import { Badge, Button, Card, Input, Progress, TopBar } from '../../../components/ui';

const RISK_LABEL: Record<number, { text: string; tone: 'green' | 'amber' | 'red' }> = {
  0: { text: 'On Track', tone: 'green' },
  1: { text: 'At Risk', tone: 'amber' },
  2: { text: 'Critical', tone: 'red' },
};

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [project, setProject] = useState<any>(null);
  const [towerName, setTowerName] = useState('');
  const [floorCount, setFloorCount] = useState('5');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');

  async function loadProject() {
    try {
      const data = await api.getProject(id);
      setProject(data);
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
    loadProject();
  }, [id]);

  async function handleAddTower(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.createTower(id, { name: towerName, floorCount: Number(floorCount) });
      setTowerName('');
      loadProject();
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (!project) {
    return <div className="p-8 text-center text-xs text-slate-400">{error || 'Loading project...'}</div>;
  }

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/projects" className="text-xs text-blue-400 hover:underline">&larr; Back to Projects</Link>
            <h1 className="text-xl font-bold text-white mt-1">{project.name}</h1>
            <p className="text-xs text-slate-400">{project.location} &bull; Overall Progress: {project.progress}%</p>
          </div>
          <Badge>{project.status}</Badge>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {role === 'PM' && (
          <Card>
            <form onSubmit={handleAddTower} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-300 mb-1">New Tower Name</label>
                <Input value={towerName} onChange={(e) => setTowerName(e.target.value)} placeholder="e.g. Tower C" required />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Number of Floors</label>
                <Input type="number" min={1} max={100} value={floorCount} onChange={(e) => setFloorCount(e.target.value)} required />
              </div>
              <Button type="submit">+ Add Tower</Button>
            </form>
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(project.towers || []).map((t: any) => {
            const floors = t.floors || [];
            const avg = floors.length
              ? Math.round(floors.reduce((s: number, f: any) => s + Number(f.completionPercentage), 0) / floors.length)
              : 0;
            const risk = RISK_LABEL[t.riskLevel] || RISK_LABEL[0];

            return (
              <Card key={t.id} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">{t.name}</h2>
                  <Badge tone={risk.tone}>{risk.text}</Badge>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>{floors.length} Floors</span>
                    <span className="font-mono">{avg}%</span>
                  </div>
                  <Progress value={avg} />
                </div>
                <Link href={`/projects/${id}/towers/${t.id}`} className="inline-block text-xs text-blue-400 hover:underline">
                  Inspect Floors & Update &rarr;
                </Link>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
