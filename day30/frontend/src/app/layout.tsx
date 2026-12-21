import type {Metadata} from 'next';
import './globals.css';
import {Providers} from '@/components/Providers';

export const metadata:Metadata={
  title:'BuildTrack — Construction Progress Tracker',
  description:'Production-hardened full-stack construction progress tracker (Day 30 Checkpoint Assessment #2)',
};

export default function RootLayout({children}:{children:React.ReactNode}){
  return (
    <html lang="en">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
