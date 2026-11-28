import {createServer as createTlsServer} from 'node:https';
import {createServer} from 'node:http';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Readable} from 'node:stream';
import {createAiRelay} from './ai-relay.mjs';

const {LOTUS_TLS_CERT,LOTUS_TLS_KEY,LOTUS_STAGE_USER,LOTUS_STAGE_PASSWORD} = process.env;
const port = Number(process.env.LOTUS_PORT ?? 8443);
const origin = new URL(process.env.LOTUS_ORIGIN ?? `https://127.0.0.1:${port}`);
const proxy = process.env.LOTUS_TLS_TERMINATED_PROXY === '1';
if ((!proxy && (!LOTUS_TLS_CERT || !LOTUS_TLS_KEY)) || !LOTUS_STAGE_USER ||
  !LOTUS_STAGE_PASSWORD || LOTUS_STAGE_PASSWORD.length < 20 ||
  origin.protocol !== 'https:' || !Number.isInteger(port) || port < 1024 || port > 65535) {
  throw Error('Certificat TLS, origine HTTPS, port et accès de préproduction requis.');
}
const digest = value => createHash('sha256').update(value).digest();
const credential = digest('Basic ' + Buffer.from(LOTUS_STAGE_USER + ':' + LOTUS_STAGE_PASSWORD).toString('base64'));
const relay = process.env.LOTUS_AI_RELAY === '1'
  ? createAiRelay({origin:origin.origin,token:process.env.LOTUS_AI_TOKEN}) : null;
const pageBody = readFileSync(new URL('../index.html',import.meta.url),'utf8');
const page = pageBody.replace('<head>',
  '<head><meta name="lotus-ai-relay" content="' + (relay ? 'enabled' : 'disabled') + '">');
const options = {requestTimeout:15_000,headersTimeout:10_000};
const serve = async (request,response) => {
  response.setHeader('cache-control','no-store');
  response.setHeader('referrer-policy','no-referrer');
  response.setHeader('permissions-policy','camera=(self), microphone=(self), geolocation=()');
  response.setHeader('x-content-type-options','nosniff');
  response.setHeader('x-frame-options','SAMEORIGIN');
  if (request.headers.host !== origin.host) {
    response.writeHead(400).end();
    return;
  }
  if (!timingSafeEqual(credential,digest(request.headers.authorization ?? ''))) {
    response.writeHead(401,{'www-authenticate':'Basic realm="LOTUS preproduction"'}).end();
    return;
  }
  if (relay && request.method === 'POST' && request.url === '/api/lotus-ia/chat') {
    if (Number(request.headers['content-length']) > 8192) {
      response.writeHead(413,{'connection':'close'}).end();
      return;
    }
    const controller = new AbortController();
    response.once('close',() => { if (!response.writableEnded) controller.abort(); });
    try {
      const incoming = new Request(origin.origin + request.url,{
        method:'POST',headers:request.headers,body:Readable.toWeb(request),duplex:'half',signal:controller.signal
      });
      const upstream = await relay(incoming);
      response.writeHead(upstream.status,Object.fromEntries(upstream.headers));
      response.end(await upstream.text());
    } catch {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    }
    return;
  }
  if (request.method !== 'GET' || !['/','/index.html'].includes(request.url)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(page);
};
const server = proxy ? createServer(options,serve) : createTlsServer({
  ...options,cert:readFileSync(LOTUS_TLS_CERT),key:readFileSync(LOTUS_TLS_KEY),minVersion:'TLSv1.2'
},serve);
server.listen(port,'127.0.0.1',() => console.log('LOTUS prêt sur ' + origin.origin));
