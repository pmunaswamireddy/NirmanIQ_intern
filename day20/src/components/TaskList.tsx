import React,{useState} from 'react';

export interface TaskItem {
  id:string;
  title:string;
  completed:boolean;
}

type FilterMode='ALL'|'ACTIVE'|'COMPLETED';

export const TaskList:React.FC<{initialTasks?:TaskItem[]}>=({initialTasks=[]})=>{
  const [tasks,setTasks]=useState<TaskItem[]>(initialTasks);
  const [input,setInput]=useState('');
  const [filter,setFilter]=useState<FilterMode>('ALL');

  const addTask=(e:React.FormEvent)=>{
    e.preventDefault();
    const trimmed=input.trim();
    if(!trimmed) return;
    setTasks((prev)=>[...prev,{id:`t-${Date.now()}-${prev.length}`,title:trimmed,completed:false}]);
    setInput('');
  };

  const toggleTask=(id:string)=>{
    setTasks((prev)=>prev.map((t)=>(t.id===id?{...t,completed:!t.completed}:t)));
  };

  const deleteTask=(id:string)=>{
    setTasks((prev)=>prev.filter((t)=>t.id!==id));
  };

  const visible=tasks.filter((t)=>{
    if(filter==='ACTIVE') return !t.completed;
    if(filter==='COMPLETED') return t.completed;
    return true;
  });

  return (
    <div>
      <form onSubmit={addTask}>
        <label htmlFor="new-task">New Task</label>
        <input
          id="new-task"
          value={input}
          onChange={(e)=>setInput(e.target.value)}
          placeholder="Add site task..."
        />
        <button type="submit">Add Task</button>
      </form>

      <div role="group" aria-label="Filter tasks">
        {(['ALL','ACTIVE','COMPLETED'] as const).map((mode)=>(
          <button
            key={mode}
            type="button"
            aria-pressed={filter===mode}
            onClick={()=>setFilter(mode)}
          >
            {mode}
          </button>
        ))}
      </div>

      {visible.length===0?(
        <p>No tasks found</p>
      ):(
        <ul>
          {visible.map((task)=>(
            <li key={task.id}>
              <input
                type="checkbox"
                checked={task.completed}
                onChange={()=>toggleTask(task.id)}
                aria-label={`Toggle ${task.title}`}
              />
              <span style={{textDecoration:task.completed?'line-through':'none'}}>{task.title}</span>
              <button type="button" onClick={()=>deleteTask(task.id)} aria-label={`Delete ${task.title}`}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
