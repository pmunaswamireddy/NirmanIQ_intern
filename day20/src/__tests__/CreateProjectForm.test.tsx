import React from 'react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe,it,expect,vi} from 'vitest';
import {CreateProjectForm} from '../components/CreateProjectForm';

const renderWithQuery=(ui:React.ReactElement)=>{
  const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
};

describe('CreateProjectForm',()=>{
  it('should show validation errors when inputs are invalid',async()=>{
    const user=userEvent.setup();
    const mockCreate=vi.fn();
    renderWithQuery(<CreateProjectForm onCreateProject={mockCreate} />);

    await user.type(screen.getByLabelText('Project Name'),'AB');
    await user.clear(screen.getByLabelText('Tower Count'));
    await user.type(screen.getByLabelText('Tower Count'),'99');
    await user.click(screen.getByRole('button',{name:'Create Project'}));

    expect(screen.getByText('Project name must be at least 3 characters')).toBeInTheDocument();
    expect(screen.getByText('Tower count must be between 1 and 50')).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('should show loading state during submit and success message when resolved',async()=>{
    const user=userEvent.setup();
    let resolveFn!:(val:{id:string;name:string})=>void;
    const mockCreate=vi.fn().mockImplementation(
      ()=>new Promise<{id:string;name:string}>((resolve)=>{resolveFn=resolve;})
    );
    renderWithQuery(<CreateProjectForm onCreateProject={mockCreate} />);

    await user.type(screen.getByLabelText('Project Name'),'Skyline Heights');
    await user.clear(screen.getByLabelText('Tower Count'));
    await user.type(screen.getByLabelText('Tower Count'),'4');
    await user.click(screen.getByRole('button',{name:'Create Project'}));

    expect(mockCreate).toHaveBeenCalledWith({name:'Skyline Heights',towerCount:4},expect.anything());
    expect(screen.getByRole('button',{name:'Creating...'})).toBeDisabled();

    resolveFn({id:'p-1',name:'Skyline Heights'});
    await waitFor(()=>{
      expect(screen.getByText('Project Skyline Heights created')).toBeInTheDocument();
    });
  });

  it('should show error alert when mutation rejects',async()=>{
    const user=userEvent.setup();
    const mockCreate=vi.fn().mockRejectedValue(new Error('Network Error'));
    renderWithQuery(<CreateProjectForm onCreateProject={mockCreate} />);

    await user.type(screen.getByLabelText('Project Name'),'Metro Plaza');
    await user.click(screen.getByRole('button',{name:'Create Project'}));

    await waitFor(()=>{
      expect(screen.getByText('Failed to create project')).toBeInTheDocument();
    });
  });
});
