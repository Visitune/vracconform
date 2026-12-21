import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchIdtfUpdates } from '../server.ts';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = path.join(projectRoot, 'public/api/idtf-updates.json');

const payload = await fetchIdtfUpdates(true);
await fs.mkdir(path.dirname(outputPath), { recursive: true });
await fs.writeFile(outputPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

console.log(
  `Instantané IDTF généré : ${payload.newsletters.length} bulletin(s), ${outputPath}`,
);
