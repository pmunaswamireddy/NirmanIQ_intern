import React,{useState} from 'react';
import {useMutation} from '@tanstack/react-query';

export interface CreateProjectPayload {
  name:string;
  towerCount:number;
}

interface CreateProjectFormProps {
  onCreateProject:(payload:CreateProjectPayload)=>Promise<{id:string;name:string}>;
}

export const CreateProjectForm:React.FC<CreateProjectFormProps>=({onCreateProject})=>{
  const [name,setName]=useState('');
  const [towerCount,setTowerCount]=useState('1');
  const [errors,setErrors]=useState<{name?:string;towerCount?:string}>({});
  const [createdName,setCreatedName]=useState<string|null>(null);

  const mutation=useMutation({
    mutationFn:onCreateProject,
    onSuccess:(res)=>{
      setCreatedName(res.name);
      setName('');
      setTowerCount('1');
    },
  });

  const handleSubmit=(e:React.FormEvent)=>{
    e.preventDefault();
    const nextErrors:{name?:string;towerCount?:string}={};
    if(name.trim().length<3) nextErrors.name='Project name must be at least 3 characters';
    const count=Number(towerCount);
    if(!Number.isInteger(count)||count<1||count>50) nextErrors.towerCount='Tower count must be between 1 and 50';

    if(Object.keys(nextErrors).length>0){
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setCreatedName(null);
    mutation.mutate({name:name.trim(),towerCount:count});
  };

  return (
    <form onSubmit={handleSubmit}>
      <div>
        <label htmlFor="project-name">Project Name</label>
        <input
          id="project-name"
          value={name}
          onChange={(e)=>setName(e.target.value)}
          placeholder="Skyline Heights"
        />
        {errors.name&&<p role="alert">{errors.name}</p>}
      </div>

      <div>
        <label htmlFor="tower-count">Tower Count</label>
        <input
          id="tower-count"
          type="number"
          value={towerCount}
          onChange={(e)=>setTowerCount(e.target.value)}
        />
        {errors.towerCount&&<p role="alert">{errors.towerCount}</p>}
      </div>

      <button type="submit" disabled={mutation.isPending}>
        {mutation.isPending?'Creating...':'Create Project'}
      </button>

      {mutation.isError&&<p role="alert">Failed to create project</p>}
      {createdName&&<p role="status">Project {createdName} created</p>}
    </form>
  );
};
