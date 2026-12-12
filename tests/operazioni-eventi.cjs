'use strict';
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const test=require('node:test');
const {request,authorize,mergedRequest,manifest,contentVersion,jpeg,apply,run,firebase}=require('../scripts/operazioni-eventi.cjs');
const moderation=require('../event-moderation.js');

const id='94866500-8dcd-4ce0-83c4-7cb9e9420ed9';
const commit='a'.repeat(40);
const repo='francescocompierchio/che-si-fa-cerignola';
const repoId=1465271665;
const owner=359093856;
const title='Serata di collaudo isolato';
const day='2090-11-02';
const event={titolo:title,citta:'Cerignola',luogo:'Locale di prova',dataInizio:day,dataFine:day,
  dataTesto:'Ore 22:00',indirizzoMappa:'Indirizzo di prova',descrizione:'Evento di prova isolato',
  costo:'',fonteUrl:'',categoria:'Locali & Serate',inEvidenza:true};
const insert={id,version:1,action:'inserisci',event};
const identity=moderation.identita(event);
const manifestPath=`eventi-admin/richieste/${id}.json`;
const posterPath=`locandine/admin/${id}.jpg`;
const env={GITHUB_EVENT_NAME:'push',GITHUB_RUN_ATTEMPT:'1',GITHUB_REPOSITORY:repo,
  GITHUB_REF:'refs/heads/main',GITHUB_SHA:commit,
  GITHUB_TOKEN:'simulato',CSF_FIREBASE_API_KEY:'configurazione',CSF_EVENT_WORKER_EMAIL:'test@example.invalid',
  CSF_EVENT_WORKER_PASSWORD:'simulato',CSF_EVENT_WORKER_UID:'worker'};
const pr={number:31,merged:true,base:{ref:'main',repo:{id:repoId}},
  head:{ref:`operazioni-eventi/${id}`,repo:{id:repoId}},user:{id:owner},merged_by:{id:owner},merge_commit_sha:commit};
const payload={repository:{id:repoId},sender:{id:owner},ref:'refs/heads/main',
  after:commit,deleted:false,forced:false,commits:[{id:commit}]};
const store=(...values)=>Object.fromEntries(values.map(([key,value])=>[key,{...value}]));
function memoryDb(initial={}){
  const state={eventiManuali:{},moderazioneEventi:{},...structuredClone(initial)};
  const writes=[];
  return {writes,state,async get(node,key){return {value:structuredClone(key===undefined?state[node]:state[node][key]??null),tag:'current'};},
    async write(node,key,previous,value){
      assert.deepEqual(state[node][key]??null,previous.value);
      if(value===null)delete state[node][key];else state[node][key]=structuredClone(value);
      writes.push([node,key]);return 'scrittura-confermata';
    }};
}
function syntheticJpeg(){
  const bytes=Buffer.alloc(120);
  Buffer.from([255,216,255,192,0,17,8,0,64,0,32]).copy(bytes);
  bytes.writeUInt16BE(0xffd9,118);
  return bytes;
}

test('accetta esclusivamente il JSON previsto e date, campi e link sicuri',()=>{
  assert.deepEqual(request(insert,id),insert);
  for(const bad of [{...insert,extra:true},{...insert,version:2},{...insert,id:'diverso'},
    {...insert,event:{...event,dataInizio:'2090-11-31'}},{...insert,event:{...event,dataFine:'2090-10-28'}},
    {...insert,event:{...event,titolo:'<div>test'}},{...insert,event:{...event,dataTesto:'ore 26:00'}},
    {...insert,event:{...event,fonteUrl:'https://nome:pwd@example.invalid/'}},
    {...insert,event:{...event,fonteUrl:'javascript:void(0)'}},{...insert,poster:'https://example.invalid/a.jpg'},
    {...insert,action:'eliminaManuale',target:'a/b',expected:contentVersion(event)}]){
    assert.throws(()=>request(bad,id));
  }
  assert.throws(()=>request({...insert,event:{...event,dataFine:'2020-06-05',dataInizio:'2020-06-05'}},id));
});
test('verifica identità GitHub, merge, origine e singolo tentativo',()=>{
  assert.equal(authorize(payload,env),commit);
  assert.deepEqual(mergedRequest(pr,commit),{id,pr:31,commit});
  for(const change of [{merged:false},{user:{id:1}},{merged_by:{id:1}},{head:{...pr.head,repo:{id:2}}},
    {head:{...pr.head,ref:`sviluppo/${id}`}},{base:{...pr.base,ref:'preview'}},{merge_commit_sha:'main'}]){
    assert.throws(()=>mergedRequest({...pr,...change},commit));
  }
  assert.throws(()=>authorize({...payload,sender:{id:2}},env));
  assert.throws(()=>authorize({...payload,forced:true},env));
  assert.throws(()=>authorize({...payload,commits:[{id:commit},{id:'b'.repeat(40)}]},env));
  assert.throws(()=>authorize({...payload,after:'b'.repeat(40)},env));
  assert.throws(()=>authorize(payload,{...env,GITHUB_RUN_ATTEMPT:'2'}));
  assert.throws(()=>authorize(payload,{...env,GITHUB_EVENT_NAME:'pull_request'}));
});
test('consente solo aggiunta di un manifest e del JPEG previsto',()=>{
  const added=filename=>({filename,status:'added'});
  assert.deepEqual(manifest([added(manifestPath),added(posterPath)],id),{path:manifestPath,poster:posterPath});
  for(const items of [[added('index.html')],[added(manifestPath),added('.github/workflows/a.yml')],
    [added(manifestPath),added(posterPath),added('README.md')],[{...added(manifestPath),status:'modified'}]]){
    assert.throws(()=>manifest(items,id));
  }
  jpeg(syntheticJpeg());
  assert.throws(()=>jpeg(Buffer.from('<svg></svg>')));
  const oversized=syntheticJpeg();oversized.writeUInt16BE(6000,7);
  assert.throws(()=>jpeg(oversized));
});
test('inserisce, conserva o rimuove JPEG e protegge da duplicati e versioni vecchie',async()=>{
  const unaffected={...event,titolo:'Un altro evento',dataInizio:'2090-11-09',dataFine:'2090-11-09'};
  const db=memoryDb({eventiManuali:store(['altro',unaffected])});
  const url=`https://raw.githubusercontent.com/${repo}/${commit}/${posterPath}`;
  const saved=await apply({...insert,posterUrl:url},db,[]);
  assert.equal(saved.value.locandinaUrl,url);
  assert.equal(saved.value.inEvidenza,true);
  await assert.rejects(apply(insert,db,[]),/duplicato/);
  await assert.rejects(apply(insert,memoryDb(),[event]),/duplicato/);
  const update={...insert,action:'modifica',target:saved.id,expected:contentVersion(saved.value),
    event:{...event,descrizione:'Aggiornato',inEvidenza:false}};
  const edited=await apply(update,db,[event]);
  assert.equal(edited.value.locandinaUrl,url);
  assert.equal(edited.value.inEvidenza,false);
  await assert.rejects(apply(update,db,[]),/conflitto/);
  const removedPoster=await apply({...update,expected:contentVersion(edited.value),poster:null},db,[]);
  assert.equal(removedPoster.value.locandinaUrl,'');
  const del={id,version:1,action:'eliminaManuale',target:saved.id,expected:contentVersion(removedPoster.value)};
  await apply(del,db,[]);
  await assert.rejects(apply(del,db,[]),/conflitto/);
  assert.deepEqual(db.state.eventiManuali,{altro:unaffected});
});
test('evidenzia, declassa, nasconde e ripristina senza modificare gli archivi',async()=>{
  const db=memoryDb();
  const original={...event,inEvidenza:false};
  let previous=null;
  for(const [action,visible,featured] of [['evidenzia',true,true],['togliEvidenza',true,false],
    ['nascondi',false,false],['ripristina',true,false]]){
    const result=await apply({action,event:identity,expected:contentVersion(previous)},db,action==='ripristina'?[]:[original]);
    previous=result.value;
    const display=moderation.applica([original],moderation.elenco(db.state.moderazioneEventi));
    assert.equal(Boolean(display.length),visible);
    assert.equal(Boolean(display[0]?.inEvidenza),featured);
  }
  assert.deepEqual(db.state.eventiManuali,{});
  assert.deepEqual(db.state.moderazioneEventi,{});
  await assert.rejects(apply({action:'nascondi',event:{...identity,titolo:'Assente'},expected:null},db,[original]),/assente/);
});
test('protegge l’identità di un record nascosto durante una modifica',async()=>{
  const db=memoryDb({eventiManuali:store(['esistente',event])});
  await apply({action:'nascondi',event:identity,expected:null},db,[]);
  await assert.rejects(apply({...insert,action:'modifica',target:'esistente',expected:contentVersion(event),
    event:{...event,titolo:'Un titolo differente'}},db,[]),/modifica-identita-moderata/);
  assert.deepEqual(db.state.eventiManuali.esistente,event);
});
test('trasporto RTDB con ETag, una scrittura e conferma della rilettura',async()=>{
  let value=null;
  let tag='null_etag';
  const fetcher=async(url,init)=>{
    assert.equal(new URL(url).pathname,'/eventiManuali/id.json');
    assert.equal(new URL(url).searchParams.get('auth'),'token-di-prova');
    assert.equal(init.redirect,'error');
    if(init.method==='PUT'){
      if(init.headers['if-match']!==tag)return new Response('null',{status:412});
      value=JSON.parse(init.body);tag='versione-2';
    }
    return new Response(JSON.stringify(value),{headers:{etag:tag}});
  };
  const db=firebase(fetcher,'token-di-prova');
  const prior=await db.get('eventiManuali','id');
  assert.equal(await db.write('eventiManuali','id',prior,event),'scrittura-confermata');
  await assert.rejects(db.write('eventiManuali','id',prior,{...event,descrizione:'stale'}),/412/);
});
test('catena completa con push, PR unita, Firebase simulato, JPEG, verifica pubblica e nessun segreto nei log',async()=>{
  const bytes=syntheticJpeg();
  const poster=createHash('sha256').update(bytes).digest('hex');
  let value=null,tag='null_etag',anonymous=false,logins=0;
  const fetcher=async(input,init)=>{
    const url=new URL(input);
    const json=data=>new Response(JSON.stringify(data));
    if(url.hostname==='api.github.com'){
      assert.equal(init.headers.authorization,'Bearer simulato');
      if(url.pathname.includes('/commits/')&&url.pathname.endsWith('/pulls'))return json([pr]);
      if(url.pathname.endsWith('/pulls/31'))return json(pr);
      if(url.pathname.endsWith('/files'))return json([manifestPath,posterPath].map(filename=>({filename,status:'added'})));
      if(url.pathname.includes('/git/trees/'))return json({truncated:false,tree:[manifestPath,posterPath].map(path=>({path,type:'blob',mode:'100644',size:120}))});
      assert.equal(url.searchParams.get('ref'),commit);
      return url.pathname.endsWith('.jpg')?new Response(bytes):json({...insert,poster});
    }
    if(url.hostname==='raw.githubusercontent.com')return new Response(bytes,{headers:{'content-type':'image/jpeg'}});
    if(url.hostname==='chesifacerignola.it')return url.pathname==='/eventi.json'?json([]):new Response('const eventiEditoriali = [];');
    if(url.hostname==='identitytoolkit.googleapis.com'){
      logins++;
      return json({idToken:'token-di-prova',localId:'worker'});
    }
    assert.equal(url.hostname,'chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app');
    if(url.pathname==='/eventiManuali.json')return json(null);
    if(init.method==='PUT'){
      assert.equal(init.headers['if-match'],tag);assert.equal(url.searchParams.get('auth'),'token-di-prova');
      value=JSON.parse(init.body);tag='ok';
    }else if(!url.searchParams.has('auth'))anonymous=true;
    return new Response(JSON.stringify(value),{headers:{etag:tag}});
  };
  const result=await run(fetcher,env,payload);
  assert.equal(result.status,'scrittura-confermata');
  assert.ok(result.link.startsWith('https://chesifacerignola.it/#evento='));
  assert.match(value.locandinaUrl,new RegExp(`${commit}/locandine/admin/`));
  assert.equal(logins,1);
  assert.equal(anonymous,true);
  assert.doesNotMatch(JSON.stringify(result),/token-di-prova|simulato|@example/);
  await assert.rejects(run(fetcher,env,{...payload,sender:{id:22}}),/origine-non-autorizzata/);
  assert.equal(logins,1);
  const noMerge=async(input,init)=>new URL(input).pathname.endsWith('/pulls')?new Response('[]'):fetcher(input,init);
  await assert.rejects(run(noMerge,env,payload),/merge-pr-non-univoco/);
  assert.equal(logins,1);
});

test('galleria: soltanto allegati numerati, digest distinti e nessuna modifica editoriale implicita',()=>{
  const gallery=[{label:'Percorso',sha256:'a'.repeat(64)},{label:'Medaglia',sha256:'b'.repeat(64)}];
  const op={id,version:1,action:'aggiungiGalleria',target:'esistente',expected:contentVersion(event),event:identity,gallery};
  assert.deepEqual(request(op,id),op);
  const added=filename=>({filename,status:'added'});
  const paths=[`locandine/${id}-galleria-01.jpg`,`locandine/${id}-galleria-02.jpg`];
  assert.deepEqual(manifest([manifestPath,...paths].map(added),id),{path:manifestPath,poster:null,gallery:paths});
  for(const bad of [{...op,gallery:[]},{...op,gallery:[gallery[0],gallery[0]]},{...op,gallery:[{...gallery[0],label:'<img>'}]},{...op,gallery:[{...gallery[0],url:'https://example.invalid/x.jpg'}]},{...op,poster:'a'.repeat(64)},{...op,event}])assert.throws(()=>request(bad,id));
  for(const files of [[manifestPath,paths[1]],[manifestPath,paths[0],posterPath],[manifestPath,paths[0],paths[0]],[manifestPath,'locandine/non-autorizzata.jpg']])assert.throws(()=>manifest(files.map(added),id));
});
test('galleria: preserva integralmente la scheda, la copertina, evidenza e controllo versione',async()=>{
  const original={...event,locandinaUrl:'https://example.invalid/copertina.jpg',locandineExtra:[{url:'https://chesifacerignola.it/locandine/precedente.jpg',label:'Precedente'}]};
  const db=memoryDb({eventiManuali:store(['esistente',original])});
  const gallery=[{label:'Percorso',sha256:'a'.repeat(64)}];
  const galleryItems=[{label:'Percorso',url:`https://chesifacerignola.it/locandine/${id}-galleria-01.jpg`}];
  const op={id,version:1,action:'aggiungiGalleria',target:'esistente',expected:contentVersion(original),event:identity,gallery,galleryItems};
  await assert.rejects(apply({...op,event:{...identity,titolo:'Altro'}},db,[]),/identita-evento/);
  const saved=await apply(op,db,[]);
  assert.deepEqual(saved.value,{...original,locandineExtra:[...original.locandineExtra,...galleryItems]});
  await assert.rejects(apply(op,db,[]),/conflitto-versione/);
  await assert.rejects(apply({...op,expected:contentVersion(saved.value)},db,[]),/immagini-duplicate/);
  assert.equal(db.writes.length,1);
});

test('galleria completa: verifica quattro JPEG prima del login e aggiunge solo immagini al record esatto',async()=>{
  const existing={...event,locandinaUrl:'https://example.invalid/copertina.jpg'};
  const paths=Array.from({length:4},(_,i)=>`locandine/${id}-galleria-0${i+1}.jpg`);
  const images=paths.map((_,i)=>{const bytes=syntheticJpeg();bytes[30]=i+1;return bytes;});
  const gallery=images.map((bytes,i)=>({label:'Immagine '+(i+1),sha256:createHash('sha256').update(bytes).digest('hex')}));
  const op={id,version:1,action:'aggiungiGalleria',target:'esistente',expected:contentVersion(existing),event:identity,gallery};
  let saved=structuredClone(existing),logins=0,writes=0,readBack=false,badImage=false;
  const fetcher=async(input,init)=>{
    const url=new URL(input),json=data=>new Response(JSON.stringify(data));
    if(url.hostname==='api.github.com'){
      if(url.pathname.includes('/commits/')&&url.pathname.endsWith('/pulls'))return json([pr]);
      if(url.pathname.endsWith('/pulls/31'))return json(pr);
      if(url.pathname.endsWith('/files')){assert.equal(url.searchParams.get('per_page'),'6');return json([manifestPath,...paths].map(filename=>({filename,status:'added'})));}
      if(url.pathname.includes('/git/trees/'))return json({truncated:false,tree:[manifestPath,...paths].map(path=>({path,type:'blob',mode:'100644',size:120}))});
      assert.equal(url.searchParams.get('ref'),commit);
      const i=paths.findIndex(path=>url.pathname.endsWith('/'+path));
      return i<0?json(op):new Response(images[i]);
    }
    if(url.hostname==='raw.githubusercontent.com'){
      const i=paths.findIndex(path=>url.pathname.endsWith('/'+path));assert.ok(i>=0);
      assert.ok(url.pathname.includes('/'+commit+'/'));
      return new Response(badImage&&i===3?images[0]:images[i],{headers:{'content-type':'image/jpeg'}});
    }
    if(url.hostname==='chesifacerignola.it')return url.pathname==='/eventi.json'?json([]):new Response('const eventiEditoriali = [];');
    if(url.hostname==='identitytoolkit.googleapis.com'){logins++;return json({idToken:'token-di-prova',localId:'worker'});}
    assert.equal(url.pathname,'/eventiManuali/esistente.json');
    if(init.method==='PUT'){assert.equal(init.headers['if-match'],'current');saved=JSON.parse(init.body);writes++;}
    else if(!url.searchParams.has('auth'))readBack=true;
    return new Response(JSON.stringify(saved),{headers:{etag:'current'}});
  };
  badImage=true;
  await assert.rejects(run(fetcher,env,payload),/galleria-pubblica-non-confermata/);
  assert.equal(logins,0);assert.equal(writes,0);
  badImage=false;
  const result=await run(fetcher,env,payload);
  assert.equal(result.status,'scrittura-confermata');
  assert.equal(logins,1);assert.equal(writes,1);assert.ok(readBack);
  assert.deepEqual(saved,{...existing,locandineExtra:paths.map((path,i)=>({url:'https://chesifacerignola.it/'+path,label:gallery[i].label}))});
});
