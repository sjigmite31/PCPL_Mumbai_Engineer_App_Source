import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'PCPL Engineer Visits',description:'Property inspections, offline drafts and office submissions'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
