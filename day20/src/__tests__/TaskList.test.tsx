import {render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect} from 'vitest';
import {TaskList} from '../components/TaskList';

describe('TaskList',()=>{
  it('should show empty state when no tasks exist',()=>{
    render(<TaskList />);
    expect(screen.getByText('No tasks found')).toBeInTheDocument();
  });

  it('should add a new task when submitted',async()=>{
    const user=userEvent.setup();
    render(<TaskList />);

    await user.type(screen.getByLabelText('New Task'),'Pour Floor 3 slab');
    await user.click(screen.getByRole('button',{name:'Add Task'}));

    expect(screen.getByText('Pour Floor 3 slab')).toBeInTheDocument();
    expect(screen.queryByText('No tasks found')).not.toBeInTheDocument();
  });

  it('should toggle, filter, and delete tasks',async()=>{
    const user=userEvent.setup();
    render(
      <TaskList
        initialTasks={[
          {id:'1',title:'Rebar check',completed:false},
          {id:'2',title:'Concrete curing',completed:true},
        ]}
      />
    );

    // Filter ACTIVE
    await user.click(screen.getByRole('button',{name:'ACTIVE'}));
    expect(screen.getByText('Rebar check')).toBeInTheDocument();
    expect(screen.queryByText('Concrete curing')).not.toBeInTheDocument();

    // Toggle Rebar check to completed -> disappears from ACTIVE filter
    await user.click(screen.getByLabelText('Toggle Rebar check'));
    expect(screen.getByText('No tasks found')).toBeInTheDocument();

    // Switch to COMPLETED and delete one
    await user.click(screen.getByRole('button',{name:'COMPLETED'}));
    expect(screen.getByText('Rebar check')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Delete Rebar check'));
    expect(screen.queryByText('Rebar check')).not.toBeInTheDocument();
  });
});
