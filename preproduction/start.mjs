import {createServer} from 'node:https';
import {createHash,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';

const {LOTUS_TLS_CERT,LOTUS_TLS_KEY,LOTUS_STAGE_USER,LOTUS_STAGE_PASSWORD} = process.env;
const port = Number(process.env.LOTUS_PORT ?? 8443);
const origin = new URL(process.env.LOTUS_ORIGIN ?? `https://127.0.0.1:${port}`);
if (!LOTUS_TLS_CERT || !LOTUS_TLS_KEY || !LOTUS_STAGE_USER ||
  !LOTUS_STAGE_PASSWORD || LOTUS_STAGE_PASSWORD.length < 20 ||
  origin.protocol !== 'https:' || !Number.isInteger(port) || port < 1024 || port > 65535) {
  throw Error('Certificat TLS, origine HTTPS, port et accès de préproduction requis.');
}
const digest = value => createHash('sha256').update(value).digest();
const credential = digest('Basic ' + Buffer.from(LOTUS_STAGE_USER + ':' + LOTUS_STAGE_PASSWORD).toString('base64'));
const page = readFileSync(new URL('../index.html',import.meta.url));
const options = {cert:readFileSync(LOTUS_TLS_CERT),key:readFileSync(LOTUS_TLS_KEY),minVersion:'TLSv1.2',
  requestTimeout:15_000,headersTimeout:10_000};

createServer(options,(request,response) => {
  response.setHeader('cache-control','no-store');
  response.setHeader('referrer-policy','no-referrer');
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
  if (request.method !== 'GET' || !['/','/index.html'].includes(request.url)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(page);
}).listen(port,'127.0.0.1',() => console.log('LOTUS prêt sur ' + origin.origin));
