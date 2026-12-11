import http from 'node:http';
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import next from 'next';

const host = '127.0.0.1';
const app = next({ dev: !existsSync('.next/BUILD_ID'), hostname: host });
await app.prepare();
const handle = app.getRequestHandler();
const server = http.createServer((req, res) => handle(req, res));
server.listen(0, host, async () => {
  const url = `http://${host}:${server.address().port}/`;
  try {
    const page = await fetch(url);
    if (!page.ok || !(await page.text()).includes('Inferno AI')) {
      throw new Error('The Inferno homepage did not load.');
    }
    console.log(`Inferno is ready at ${url}\nKeep this window open while using the app.`);
    if (!process.argv.includes('--check')) {
      spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true });
    } else {
      server.closeAllConnections();
      server.close();
      await app.close();
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
});
