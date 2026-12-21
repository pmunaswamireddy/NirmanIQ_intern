'use client';
import React from 'react';

interface ErrorBoundaryProps {
  children:React.ReactNode;
  fallbackTitle?:string;
}

interface ErrorBoundaryState {
  hasError:boolean;
  message:string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps,ErrorBoundaryState> {
  constructor(props:ErrorBoundaryProps){
    super(props);
    this.state={hasError:false,message:''};
  }

  static getDerivedStateFromError(error:Error):ErrorBoundaryState{
    return {hasError:true,message:error?.message||'Unexpected UI error'};
  }

  componentDidCatch(_error:Error){
    // Error is contained here so the rest of the app keeps working
  }

  handleRetry=()=>{
    this.setState({hasError:false,message:''});
  };

  render(){
    if(this.state.hasError){
      return (
        <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-6 text-slate-200">
          <h2 className="text-lg font-semibold text-rose-300">
            {this.props.fallbackTitle||'Something went wrong in this section'}
          </h2>
          <p className="mt-1 text-sm text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
