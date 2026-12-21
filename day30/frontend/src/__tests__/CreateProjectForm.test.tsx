import {describe,it,expect,vi} from 'vitest';
import {render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {CreateProjectForm} from '@/components/CreateProjectForm';

describe('CreateProjectForm',()=>{
  it('shows Zod validation errors when fields are empty or short',async ()=>{
    const onSubmit=vi.fn();
    render(<CreateProjectForm onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole('button',{name:/create project/i}));
    expect(await screen.findByText(/at least 3 characters/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid values and disables button while loading',async ()=>{
    const onSubmit=vi.fn().mockResolvedValue(undefined);
    const {rerender}=render(<CreateProjectForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText(/project name/i),'Emerald Park');
    await userEvent.type(screen.getByLabelText(/location/i),'Pune');
    await userEvent.click(screen.getByRole('button',{name:/create project/i}));

    await waitFor(()=>{
      expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({
        name:'Emerald Park',
        location:'Pune',
        status:'ACTIVE',
      }));
    });

    rerender(<CreateProjectForm onSubmit={onSubmit} isLoading={true} />);
    expect(screen.getByRole('button',{name:/creating/i})).toBeDisabled();
  });
});
