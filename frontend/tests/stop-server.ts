import { writeFile } from 'node:fs/promises';

// Exit our fixture gracefully before Playwright performs Windows process cleanup.
export default async function () {
  await writeFile(new URL('../.browser-stop', import.meta.url), 'stop');
}
