import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = dirname(fileURLToPath(import.meta.url));
const target = resolve(root, 'vercel-dist');
const copy = async (from, to=from) => {
  const dest=resolve(target,to); await mkdir(dirname(dest),{recursive:true});
  await copyFile(resolve(root,from),dest);
};
await mkdir(target,{recursive:true});
for (const file of ['desk.css','manager.mjs','desk_state.mjs','operations.mjs','recovery.mjs','hosted-demo.mjs','outlook.html','data/pickups.json','artifacts/forecast-evidence.json']) await copy(file);
await copy('artifacts/warehouse-report.html','out/report.html');
const html=await readFile(resolve(root,'index.html'),'utf8');
if (html.includes('fetch("/api/state"') && html.includes('fetch("/api/action"')) {
  // The bundled React frontend is produced by the upstream team's build.
  // Replace only its local API call sites; no npm/Python build needed on Vercel.
  const hosted=html.replace('<script type="module">','<script type="module">import { demoFetch } from "./hosted-demo.mjs";\n').replaceAll('fetch("/api/','demoFetch("/api/').replace('The local desk is not connected. Start python desk_server.py, then reconnect. Your saved data stays on the server.','Hosted demo unavailable. Reload or enable browser session storage.').replace('<body>','<body><div role="note" style="position:fixed;z-index:1000;bottom:0;right:0;padding:4px 10px;font:12px system-ui;background:#172b4d;color:white;pointer-events:none">Hosted simulation · browser-tab storage only</div>');
  await writeFile(resolve(target,'index.html'),hosted);
} else {
  await writeFile(resolve(target,'index.html'),html.replace('Estimated arrivals and simulated staff actions.','Hosted simulation: decisions persist only in this browser tab; no shared server ledger. Estimated arrivals and simulated staff actions.'));
}
const desk=await readFile(resolve(root,'desk.mjs'),'utf8');
if (!desk.includes('fetch("./api/state"') || !desk.includes('fetch("./api/action"')) throw new Error('Desk transport call sites changed; update hosted adapter.');
await writeFile(resolve(target,'desk.mjs'), 'import { demoFetch } from "./hosted-demo.mjs";\n' + desk.replaceAll('fetch("./api/','demoFetch("./api/').replace('Durable desk unavailable. Run python desk_server.py and open the loopback address.','Hosted demo unavailable. Reload or enable browser session storage.'));
console.log('Built verified hosted simulation in vercel-dist');
