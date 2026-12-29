'use client';
import React,{useState} from 'react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Toaster} from 'sonner';
import {useUiStore} from '@/stores/ui.store';
import {ErrorBoundary} from './ErrorBoundary';
import {GlobalErrorGuard} from './GlobalErrorGuard';
import {RealtimeBridge} from './RealtimeBridge';
import {CommandPalette} from './CommandPalette';

function ThemedToaster(){
  const theme=useUiStore((s)=>s.theme);
  return <Toaster richColors position="top-right" theme={theme} />;
}

export function Providers({children}:{children:React.ReactNode}){
  const [client]=useState(()=>new QueryClient({
    defaultOptions:{
      queries:{
        staleTime:30000,
        retry:1,
        refetchOnWindowFocus:false,
      },
    },
  }));

  return (
    <ErrorBoundary fallbackTitle="BuildTrack encountered a rendering error">
      <QueryClientProvider client={client}>
        <GlobalErrorGuard>
          <RealtimeBridge />
          <CommandPalette />
          {children}
          <ThemedToaster />
        </GlobalErrorGuard>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
