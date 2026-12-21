import {describe,it,expect} from 'vitest';
import {render,screen} from '@testing-library/react';
import {ProgressBar} from '@/components/ProgressBar';

describe('ProgressBar',()=>{
  it('clamps out-of-range and NaN values safely',()=>{
    const {rerender}=render(<ProgressBar value={150} label="Tower A" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','100');
    expect(screen.getByText('100%')).toBeInTheDocument();

    rerender(<ProgressBar value={-20} label="Tower B" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');

    rerender(<ProgressBar value={Number.NaN} label="Tower C" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');
  });

  it('applies risk colors by completion threshold',()=>{
    const {container,rerender}=render(<ProgressBar value={15} />);
    expect(container.querySelector('.bg-rose-500')).toBeInTheDocument();

    rerender(<ProgressBar value={45} />);
    expect(container.querySelector('.bg-amber-500')).toBeInTheDocument();

    rerender(<ProgressBar value={75} />);
    expect(container.querySelector('.bg-sky-500')).toBeInTheDocument();

    rerender(<ProgressBar value={100} />);
    expect(container.querySelector('.bg-emerald-500')).toBeInTheDocument();
  });
});
