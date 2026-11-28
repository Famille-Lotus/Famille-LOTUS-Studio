import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAiRelay} from './ai-relay.mjs';

const origin = 'https://lotus.example';
const request = (value,from=origin,type='application/json') =>
  new Request(origin+'/api/lotus-ia/chat',{method:'POST',headers:{origin:from,'content-type':type},body:JSON.stringify(value)});

test('relais privé, validation, confidentialité de la réponse et plafond par minute',async () => {
  let count = 0;
  let clock = 1000;
  const relay = createAiRelay({origin,token:'jeton-fictif',now:()=>clock,send:async (url,options)=>{
    count++;
    assert.equal(url,'https://lotus-ia.dethierhelene.workers.dev/chat');
    assert.equal(options.redirect,'error');
    assert.equal(options.headers.authorization,'Bearer jeton-fictif');
    assert.deepEqual(JSON.parse(options.body),{message:'Texte de prétest'});
    return Response.json({answer:'Réponse fictive',private:'interne'});
  }});
  assert.equal((await relay(request({message:'ok'},'https://autre.example'))).status,403);
  assert.equal((await relay(request({message:'ok'},origin,'text/plain'))).status,415);
  assert.equal((await relay(request({message:'x'.repeat(9000)}))).status,413);
  assert.equal((await relay(request({message:'x'.repeat(2001)}))).status,400);
  assert.equal(count,0);
  for (let i=0;i<6;i++) {
    const response = await relay(request({message:' Texte de prétest ' ,extra:'ignoré'}));
    assert.equal(response.status,200);
    assert.deepEqual(await response.json(),{answer:'Réponse fictive'});
  }
  assert.equal((await relay(request({message:'Texte de prétest'}))).status,429);
  clock += 60_001;
  assert.equal((await relay(request({message:'Texte de prétest'}))).status,200);
});
test('erreurs du fournisseur et limites de réponse',async () => {
  for (const [response,status] of [
    [new Response(null,{status:401}),503],
    [new Response(null,{status:429}),429],
    [Response.json({answer:'x'.repeat(70_000)}),502],
    [Response.json({answer:''}),502]
  ]) {
    const relay = createAiRelay({origin,token:'fictif',send:async()=>response});
    assert.equal((await relay(request({message:'Fictif'}))).status,status);
  }
});
