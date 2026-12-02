import { packager } from '@electron/packager';
import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
const stage = '.cache/windows-stage';
await mkdir(stage, { recursive: true });
await cp('dist', `${stage}/dist`, { recursive: true, force: true });
await cp('electron', `${stage}/electron`, { recursive: true, force: true });
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
await writeFile(
  `${stage}/package.json`,
  JSON.stringify({
    name: 'anime-ball',
    version: pkg.version,
    main: 'electron/main.cjs',
    description: pkg.description,
    author: 'Game-hub contributors',
    license: 'MIT',
  }),
);
await cp('LICENSE', `${stage}/LICENSE`);
const electronVersion = JSON.parse(
  await readFile('node_modules/electron/package.json', 'utf8'),
).version;
const paths = await packager({
  dir: stage,
  out: 'release',
  name: 'AnimeBall',
  executableName: 'AnimeBall',
  platform: 'win32',
  arch: 'x64',
  electronVersion,
  asar: true,
  overwrite: true,
  prune: false,
  win32metadata: {
    CompanyName: 'Game-hub contributors',
    FileDescription: 'Anime Ball physics laboratory',
    ProductName: 'Anime Ball',
  },
});
console.log('Windows portable application:', paths.join(', '));
