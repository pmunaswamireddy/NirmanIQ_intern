'use client';
import React from 'react';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {createProjectSchema,CreateProjectValues} from '@/lib/schemas';

interface CreateProjectFormProps {
  onSubmit:(values:CreateProjectValues)=>Promise<unknown>|void;
  isLoading?:boolean;
  onCancel?:()=>void;
}

export function CreateProjectForm({onSubmit,isLoading=false,onCancel}:CreateProjectFormProps){
  const {
    register,
    handleSubmit,
    reset,
    formState:{errors},
  }=useForm<CreateProjectValues>({
    resolver:zodResolver(createProjectSchema),
    defaultValues:{name:'',location:'',status:'ACTIVE',initialTowers:1,initialFloors:4},
  });

  const submit=async (values:CreateProjectValues)=>{
    await onSubmit(values);
    reset();
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="proj-name" className="mb-1 block text-xs font-medium text-slate-300">
          Project Name
        </label>
        <input
          id="proj-name"
          type="text"
          placeholder="e.g. Emerald Residency"
          {...register('name')}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
        />
        {errors.name&&<p className="mt-1 text-xs text-rose-400">{errors.name.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="proj-location" className="mb-1 block text-xs font-medium text-slate-300">
            Location
          </label>
          <input
            id="proj-location"
            type="text"
            placeholder="e.g. Bengaluru"
            {...register('location')}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
          />
          {errors.location&&<p className="mt-1 text-xs text-rose-400">{errors.location.message}</p>}
        </div>

        <div>
          <label htmlFor="proj-status" className="mb-1 block text-xs font-medium text-slate-300">
            Status
          </label>
          <select
            id="proj-status"
            {...register('status')}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
          >
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="proj-towers" className="mb-1 block text-xs font-medium text-slate-300">
            Initial Towers
          </label>
          <input
            id="proj-towers"
            type="number"
            min={0}
            max={20}
            {...register('initialTowers')}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
          />
          {errors.initialTowers&&<p className="mt-1 text-xs text-rose-400">{errors.initialTowers.message}</p>}
        </div>
        <div>
          <label htmlFor="proj-floors" className="mb-1 block text-xs font-medium text-slate-300">
            Floors per Tower
          </label>
          <input
            id="proj-floors"
            type="number"
            min={1}
            max={60}
            {...register('initialFloors')}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-sky-400"
          />
          {errors.initialFloors&&<p className="mt-1 text-xs text-rose-400">{errors.initialFloors.message}</p>}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        {onCancel&&(
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
        >
          {isLoading?'Creating...':'Create Project'}
        </button>
      </div>
    </form>
  );
}
