import React,{useState,useEffect,useRef} from 'react';

interface NewProjectDialogProps {
  open:boolean;
  onClose:()=>void;
  onCreate:(name:string,location:string)=>void;
}

export const NewProjectDialog:React.FC<NewProjectDialogProps>=({open,onClose,onCreate})=>{
  const [name,setName]=useState('');
  const [location,setLocation]=useState('');
  const [error,setError]=useState<string|null>(null);
  const inputRef=useRef<HTMLInputElement|null>(null);

  useEffect(()=>{
    if(open){
      setError(null);
      setTimeout(()=>inputRef.current?.focus(),20);
    }
  },[open]);

  if(!open) return null;

  const handleSubmit=(e:React.FormEvent)=>{
    e.preventDefault();
    if(name.trim().length<3){
      setError('Project name must be at least 3 characters (inline validation).');
      return;
    }
    onCreate(name.trim(),location.trim()||'Hyderabad');
    setName('');
    setLocation('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 id="new-project-title" className="text-base font-bold text-white">Create New Project</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-slate-400 hover:text-white px-2 py-1 rounded cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            &#10005;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label htmlFor="proj-name" className="block text-slate-300 font-semibold mb-1">Project Name *</label>
            <input
              ref={inputRef}
              id="proj-name"
              value={name}
              onChange={(e)=>{setName(e.target.value);setError(null);}}
              placeholder="e.g. Crestview Towers"
              aria-invalid={!!error}
              aria-describedby={error?'proj-name-error':undefined}
              className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-blue-500"
            />
            {error&&<p id="proj-name-error" role="alert" className="text-rose-400 mt-1">{error}</p>}
          </div>

          <div>
            <label htmlFor="proj-loc" className="block text-slate-300 font-semibold mb-1">Location</label>
            <input
              id="proj-loc"
              value={location}
              onChange={(e)=>setLocation(e.target.value)}
              placeholder="e.g. Bengaluru"
              className="w-full p-2 bg-slate-950 border border-slate-700 rounded text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer">
              Cancel (Esc)
            </button>
            <button type="submit" className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded cursor-pointer">
              Create Project
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
