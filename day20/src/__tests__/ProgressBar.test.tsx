import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {ProgressBar} from '../components/ProgressBar';

describe('ProgressBar',()=>{
  it('should render percentage and emerald color when risk is ON_TRACK',()=>{
    render(<ProgressBar progress={65} risk="ON_TRACK" label="Tower A" />);
    expect(screen.getByText('Tower A')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','65');
    expect(screen.getByTestId('progress-fill')).toHaveClass('bg-emerald-500');
  });

  it('should render amber color when risk is AT_RISK',()=>{
    render(<ProgressBar progress={45} risk="AT_RISK" />);
    expect(screen.getByTestId('progress-fill')).toHaveClass('bg-amber-500');
  });

  it('should render rose color when risk is CRITICAL',()=>{
    render(<ProgressBar progress={20} risk="CRITICAL" />);
    expect(screen.getByTestId('progress-fill')).toHaveClass('bg-rose-500');
  });

  it('should clamp values below 0 to 0% and above 100 to 100%',()=>{
    const {rerender}=render(<ProgressBar progress={-15} />);
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','0');

    rerender(<ProgressBar progress={140} />);
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow','100');
  });
});
