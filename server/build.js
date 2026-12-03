import { cp, mkdir, rm } from 'node:fs/promises';
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });

// The production homepage is rendered by api/home.js using the template in public.
await rm('dist/index.html', { force: true });
