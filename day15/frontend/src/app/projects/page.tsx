'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getAuth } from '../../lib/api';
import { Badge, Button, Card, Input, Progress, TopBar } from '../../components/ui';

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('Hyderabad');
  const [error, setError] = useState('');
  const [role, setRole] = useState('');

  async function loadProjects() {
    try {
      const data = await api.getProjects(status, search);
      setProjects(data);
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
    loadProjects();
  }, [status, search]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await api.createProject({ name, location, status: 'ACTIVE' });
      setName('');
      setShowForm(false);
      loadProjects();
    } catch (err: any) {
      setError(err.message);
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteProject(id);
      loadProjects();
    } catch (err: any) {
      setError(err.message);
    }
  }

  return (
    <div className="min-h-screen">
      <TopBar />
      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-bold text-white">Projects</h1>
          {role === 'PM' && (
            <Button onClick={() => setShowForm(!showForm)}>
              {showForm ? 'Cancel' : '+ New Project'}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <Input
              placeholder="Search by project name or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="ON_HOLD">ON_HOLD</option>
          </select>
        </div>

        {error && <p className="text-xs text-rose-400">{error}</p>}

        {showForm && role === 'PM' && (
          <Card>
            <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Project Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Metro Plaza" required />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Location</label>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} required />
              </div>
              <Button type="submit">Create Project</Button>
            </form>
          </Card>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <Card key={p.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link href={`/projects/${p.id}`} className="text-sm font-bold text-blue-400 hover:underline">
                    {p.name}
                  </Link>
                  <p className="text-xs text-slate-400">{p.location}</p>
                </div>
                <Badge tone={p.status === 'COMPLETED' ? 'green' : 'blue'}>{p.status}</Badge>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Overall Progress</span>
                  <span className="font-mono">{p.progress}%</span>
                </div>
                <Progress value={p.progress} />
              </div>

              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-400">{p.towers?.length || 0} Towers</span>
                <div className="flex gap-2">
                  <Link href={`/projects/${p.id}`} className="text-blue-400 hover:underline">View Towers &rarr;</Link>
                  {role === 'PM' && (
                    <button type="button" onClick={() => handleDelete(p.id)} className="text-rose-400 hover:underline cursor-pointer">
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
}
