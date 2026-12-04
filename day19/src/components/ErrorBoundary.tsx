import {Component,ErrorInfo,ReactNode} from 'react';

interface ErrorBoundaryProps {
  children:ReactNode;
  scope?:'page'|'component';
  title?:string;
  onReset?:()=>void;
}

interface ErrorBoundaryState {
  hasError:boolean;
  message:string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps,ErrorBoundaryState>{
  constructor(props:ErrorBoundaryProps){
    super(props);
    this.state={hasError:false,message:''};
  }

  static getDerivedStateFromError(error:Error):ErrorBoundaryState{
    return {hasError:true,message:error.message||'Unexpected render failure'};
  }

  componentDidCatch(error:Error,info:ErrorInfo){
    console.error(`[ErrorBoundary:${this.props.scope||'component'}]`,error,info.componentStack);
  }

  handleRetry=()=>{
    this.props.onReset?.();
    this.setState({hasError:false,message:''});
  };

  render(){
    if(!this.state.hasError) return this.props.children;

    const isPage=this.props.scope==='page';
    return (
      <div
        role="alert"
        className={`${isPage?'min-h-screen flex items-center justify-center p-6 bg-slate-950':'p-5 rounded-xl bg-rose-950/30 border border-rose-500/40'} text-left`}
      >
        <div className={`${isPage?'max-w-md w-full p-6 rounded-xl bg-slate-900 border border-rose-500/40':'w-full'} space-y-3`}>
          <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
            <span aria-hidden="true">&#9888;</span>
            <h2>{this.props.title||(isPage?'Something went wrong':'Widget failed to render')}</h2>
          </div>
          <p className="text-xs text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleRetry}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }
}
