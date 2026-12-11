import dynamic from 'next/dynamic';
import Head from 'next/head';

const Workspace = dynamic(() => import('../frontend/src/main'), { ssr: false });
export default function Home() {
  return <><Head><title>Inferno AI · Pickup operations</title><meta name="viewport" content="width=device-width, initial-scale=1"/></Head><div id="root"><Workspace/></div></>;
}
