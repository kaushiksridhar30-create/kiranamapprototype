import 'dotenv/config';
import http from 'node:http';
import { getDb } from './db.js';
import { createApp } from './app.js';
import { initWebSocket } from './ws.js';
import { seedIfEmpty } from './seed.js';

const PORT = Number(process.env.PORT || 4000);

getDb();
seedIfEmpty();

const app = createApp();
const server = http.createServer(app);
initWebSocket(server);

server.listen(PORT, () => {
  console.log(`KiranaMap API & WS listening on http://localhost:${PORT}`);
});
