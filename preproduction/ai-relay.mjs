const historicalEndpoint = 'https://lotus-ia.dethierhelene.workers.dev/chat';
const minute = 60_000;
const day = 24 * 60 * minute;

async function boundedJson(body, limit) {
  if (!body) throw Error('Corps absent.');
  const reader = body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        throw RangeError('Corps trop volumineux.');
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally {
    reader.releaseLock();
  }
}

function result(status, payload) {
  return Response.json(payload,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
}

export function createAiRelay({origin,token,send=fetch,now=Date.now}) {
  if (typeof token !== 'string' || !token || /[\u0000-\u001f\u007f]/.test(token)) {
    throw Error('Jeton du relais IA absent ou invalide.');
  }
  let recent = [];
  let active = false;
  return async request => {
    if (request.method !== 'POST' || request.headers.get('origin') !== origin) {
      return result(403,{error:'Origine refusée.'});
    }
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      return result(415,{error:'Requête JSON requise.'});
    }
    let input;
    try {
      input = await boundedJson(request.body,8192);
    } catch (error) {
      return result(error instanceof RangeError ? 413 : 400,{error:'Requête IA invalide.'});
    }
    if (typeof input?.message !== 'string' || !input.message.trim() || input.message.length > 2000) {
      return result(400,{error:'La question doit contenir entre 1 et 2 000 caractères.'});
    }
    if (request.signal.aborted) return result(400,{error:'Requête interrompue.'});
    const stamp = now();
    recent = recent.filter(time => time > stamp-day);
    if (active || recent.length >= 60 || recent.filter(time => time > stamp-minute).length >= 6) {
      return result(429,{error:'Limite de préproduction atteinte.'});
    }
    recent.push(stamp);
    active = true;
    try {
      const response = await send(historicalEndpoint,{
        method:'POST',redirect:'error',signal:AbortSignal.any([request.signal,AbortSignal.timeout(15_000)]),
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},
        body:JSON.stringify({message:input.message.trim()})
      });
      if (!response.ok) {
        if (response.status === 429) return result(429,{error:'Le fournisseur limite les demandes.'});
        if (response.status === 401 || response.status === 403) return result(503,{code:'provider_access'});
        return result(502,{error:'Service IA indisponible.'});
      }
      const data = await boundedJson(response.body,64*1024);
      if (typeof data?.answer !== 'string' || !data.answer.trim() || data.answer.length > 16_000) {
        return result(502,{error:'Réponse IA invalide.'});
      }
      return result(200,{answer:data.answer});
    } catch (error) {
      return result(error?.name === 'TimeoutError' ? 504 : 502,{error:'Service IA indisponible.'});
    } finally {
      active = false;
    }
  };
}
