import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname=path.dirname(fileURLToPath(import.meta.url));
const html=fs.readFileSync(path.join(__dirname,'app.html'),'utf8');

const server=http.createServer((_req,res)=>{
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  res.end(html);
});

server.listen(3028,'127.0.0.1',()=>{
  console.log('[BuildTrack] Day 27 E2E app listening on http://127.0.0.1:3028');
});
