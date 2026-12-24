import { startServer } from './app';
const port = Number(process.env.PORT) || 8787; const s = await startServer({ port, dir: process.env.CLIENT_DIR ?? 'dist/client' }); console.log(`Patang Pals on ${s.port}`);
