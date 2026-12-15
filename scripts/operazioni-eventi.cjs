'use strict';

const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {readFileSync}=require('node:fs');
const events=require('../event-tools.js');
const moderation=require('../event-moderation.js');

const repo='francescocompierchio/che-si-fa-cerignola';
const repoId=1465271665;
const ownerId=359093856;
const origin='https://chesifacerignola.it';
const database='https://chesifa-cerignola-default-rtdb.europe-west1.firebasedatabase.app';
const github='https://api.github.com';
const uuid='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const pathPattern=new RegExp(`^eventi-admin/richieste/(${uuid})\\.json$`);
const categories=new Set(['Locali & Serate','Attività serali','Famiglie & Bambini','Natura & Escursioni',
  'Attività diurne','Luoghi da visitare','Musica & Concerti','Sagre & Food','Sport','Altro','Teatro & Spettacoli']);
const limits={titolo:170,citta:80,luogo:170,dataInizio:10,dataFine:10,dataTesto:125,
  indirizzoMappa:250,descrizione:2000,costo:150,fonteUrl:500};
const modes={evidenzia:'evidenza',togliEvidenza:'ordinario',nascondi:'nascosto',ripristina:null};
const hash=value=>createHash('sha256').update(value).digest('hex');
const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(value);
const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function guard(ok,code){if(!ok)throw new Error(code);}
function keys(value,required,optional=[]){
  guard(object(value)&&required.every(key=>Object.hasOwn(value,key))&&
    Object.keys(value).every(key=>required.includes(key)||optional.includes(key)),'campi-non-ammessi');
}
function text(value,max,empty=false,multiline=false){
  guard(typeof value==='string'&&value.length<=max,'testo-non-valido');
  const normalized=value.replace(/\r\n/g,'\n').normalize('NFC').trim();
  guard(!/[\x00-\x09\x0b-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/u.test(normalized)&&
    (multiline||!normalized.includes('\n')),'testo-non-valido');
  guard(empty||normalized.length>0,'campo-vuoto');
  return normalized;
}
function date(value){
  guard(typeof value==='string'&&/^20\d\d-\d\d-\d\d$/.test(value)&&
    Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value,'data-non-valida');
  return value;
}
function today(){
  const parts=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const value=Object.fromEntries(parts.map(({type,value})=>[type,value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function source(value){
  if(!value)return '';
  let url;
  try{url=new URL(value);}catch{throw new Error('fonte-non-valida');}
  guard(url.protocol==='https:'&&!url.username&&!url.password,'fonte-non-valida');
  return url.href;
}
function identity(value){
  keys(value,['titolo','citta','luogo','dataInizio']);
  return {titolo:text(value.titolo,limits.titolo),citta:text(value.citta,limits.citta),
    luogo:text(value.luogo,limits.luogo),dataInizio:date(value.dataInizio)};
}
function event(value,now){
  keys(value,[...Object.keys(limits),'categoria','inEvidenza']);
  const out=Object.fromEntries(Object.entries(limits).map(([field,max])=>[field,text(value[field],max,['costo','fonteUrl'].includes(field),field==='descrizione')]));
  date(out.dataInizio);date(out.dataFine);
  guard(out.dataInizio<=out.dataFine&&out.dataFine>=now,'intervallo-evento-non-valido');
  guard(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/.test(out.dataTesto),'orario-mancante');
  guard(categories.has(value.categoria)&&typeof value.inEvidenza==='boolean','categoria-o-evidenza-non-valida');
  return {...out,fonteUrl:source(out.fonteUrl),categoria:value.categoria,inEvidenza:value.inEvidenza};
}
function request(value,uuidValue,now=today()){
  guard(object(value)&&value.version===1&&value.id===uuidValue,'richiesta-non-valida');
  const required=['version','id','action'];
  switch(value.action){
    case 'inserisci': keys(value,[...required,'event'],['poster']);break;
    case 'modifica': keys(value,[...required,'target','expected','event'],['poster']);break;
    case 'eliminaManuale': keys(value,[...required,'target','expected']);break;
    case 'aggiungiGalleria': {
      keys(value,[...required,'target','expected','event','gallery']);
      guard(safeId(value.target)&&digest(value.expected),'versione-manuale-non-valida');
      guard(Array.isArray(value.gallery)&&value.gallery.length>=1&&value.gallery.length<=4,'galleria-non-valida');
      const gallery=value.gallery.map(item=>{
        keys(item,['label','sha256']);
        guard(digest(item.sha256),'impronta-galleria-non-valida');
        return {label:text(item.label,80),sha256:item.sha256};
      });
      guard(new Set(gallery.map(x=>x.sha256)).size===gallery.length,'immagini-duplicate');
      return {...value,event:identity(value.event),gallery};
    }
    case 'evidenzia': case 'togliEvidenza': case 'nascondi': case 'ripristina':
      keys(value,[...required,'event','expected']);
      return {...value,event:identity(value.event),expected:expected(value.expected)};
    default: throw new Error('azione-non-ammessa');
  }
  if(value.action!=='inserisci')guard(safeId(value.target)&&digest(value.expected),'versione-manuale-non-valida');
  if(Object.hasOwn(value,'poster')){
    const clear=value.action==='modifica'&&value.poster===null;
    guard(clear||digest(value.poster),'locandina-non-valida');
  }
  return value.action==='eliminaManuale'?value:{...value,event:event(value.event,now)};
}
function expected(value){
  guard(value===null||digest(value),'versione-moderazione-non-valida');
  return value;
}
function contentVersion(value){
  if(value===null)return null;
  function sort(item){
    if(Array.isArray(item))return item.map(sort);
    if(!object(item))return item;
    return Object.fromEntries(Object.keys(item).sort().map(key=>[key,sort(item[key])]));
  }
  return hash(JSON.stringify(sort(value)));
}
function authorize(payload,env){
  const commit=payload?.after;
  guard(env.GITHUB_EVENT_NAME==='push'&&env.GITHUB_RUN_ATTEMPT==='1'&&env.GITHUB_REF==='refs/heads/main'&&
    env.GITHUB_REPOSITORY===repo&&payload.repository?.id===repoId&&payload.ref==='refs/heads/main'&&
    payload.sender?.id===ownerId&&payload.deleted===false&&payload.forced===false&&
    sha(commit)&&env.GITHUB_SHA===commit&&Array.isArray(payload.commits)&&
    payload.commits.length===1&&payload.commits[0]?.id===commit,'origine-non-autorizzata');
  return commit;
}
function mergedRequest(pr,commit){
  guard(pr?.merged===true&&pr.base?.ref==='main'&&pr.base?.repo?.id===repoId&&pr.head?.repo?.id===repoId&&
    pr.user?.id===ownerId&&pr.merged_by?.id===ownerId&&Number.isSafeInteger(pr.number)&&pr.number>0&&
    pr.merge_commit_sha===commit,'merge-non-autorizzato');
  return {id:requestBranch(pr.head.ref),pr:pr.number,commit};
}
function requestBranch(ref){
  const match=typeof ref==='string'&&new RegExp(`^operazioni-eventi/(${uuid})$`).exec(ref);
  guard(match,'ramo-non-autorizzato');
  return match[1];
}
function galleryPath(id,i){return `locandine/${id}-galleria-${String(i+1).padStart(2,'0')}.jpg`;}
function manifest(files,id){
  guard(Array.isArray(files)&&files.length>=1&&files.length<=5&&files.every(f=>f.status==='added'),'diff-non-ammesso');
  const path=`eventi-admin/richieste/${id}.json`;
  const poster=`locandine/admin/${id}.jpg`;
  const names=new Set(files.map(f=>f.filename));
  guard(pathPattern.test(path)&&names.size===files.length&&names.has(path),'file-non-ammesso');
  const gallery=Array.from({length:files.length-1},(_,i)=>galleryPath(id,i));
  if(gallery.length&&gallery.every(name=>names.has(name)))return {path,poster:null,gallery};
  guard(files.length<=2&&files.every(f=>[path,poster].includes(f.filename)),'file-non-ammesso');
  return {path,poster:files.length===2?poster:null};
}
function galleryManifest(op,wanted){
  const paths=wanted.gallery??[];
  guard(op.action==='aggiungiGalleria'?(!wanted.poster&&paths.length===op.gallery.length):paths.length===0,'file-galleria-incoerenti');
  guard(Boolean(op.poster)===Boolean(wanted.poster),'file-locandina-incoerente');
  return paths;
}
function parse(raw,id){
  guard(Buffer.byteLength(raw)<=12000,'richiesta-troppo-grande');
  let data;
  try{data=JSON.parse(raw);}catch{throw new Error('json-non-valido');}
  return request(data,id);
}
function validateCandidate(pr){
  const id=requestBranch(pr?.head?.ref);
  guard(pr.base?.repo?.id===repoId&&pr.head?.repo?.id===repoId&&pr.user?.id===ownerId&&
    sha(pr.base?.sha)&&sha(pr.head?.sha),'origine-non-autorizzata');
  const git=(...args)=>execFileSync('git',args,{maxBuffer:400000});
  const base=git('merge-base',pr.base.sha,pr.head.sha).toString().trim();
  const parts=git('diff','--name-status','--no-renames','-z',base,pr.head.sha).toString().split('\0').slice(0,-1);
  const files=[];
  for(let i=0;i<parts.length;i+=2)files.push({status:parts[i]==='A'?'added':parts[i],filename:parts[i+1]});
  const wanted=manifest(files,id);
  const read=path=>{
    guard(git('ls-tree',pr.head.sha,'--',path).toString().startsWith('100644 blob '),'tipo-file-non-ammesso');
    return git('show',`${pr.head.sha}:${path}`);
  };
  const op=parse(read(wanted.path).toString(),id);
  const gallery=galleryManifest(op,wanted);
  for(const [i,path] of gallery.entries()){
    const bytes=read(path);
    jpeg(bytes);
    guard(hash(bytes)===op.gallery[i].sha256,'impronta-galleria-errata');
  }
  if(wanted.poster){
    const bytes=read(wanted.poster);
    jpeg(bytes);
    guard(hash(bytes)===op.poster,'impronta-locandina-errata');
  }
  console.log('Richiesta valida sullo SHA esatto '+pr.head.sha);
}
function jpeg(bytes){
  guard(bytes.length>=100&&bytes.length<=300000&&bytes.readUInt16BE()===0xffd8&&
    bytes.readUInt16BE(bytes.length-2)===0xffd9,'jpeg-non-valido');
  for(let offset=2;offset+8<bytes.length;){
    const marker=bytes.readUInt16BE(offset);
    const length=bytes.readUInt16BE(offset+2);
    if([0xffc0,0xffc1,0xffc2].includes(marker)){
      const height=bytes.readUInt16BE(offset+5),width=bytes.readUInt16BE(offset+7);
      guard(length>=8&&height>=32&&width>=32&&height<=2200&&width<=2200,'dimensioni-jpeg-non-valide');
      return;
    }
    guard((marker&0xff00)===0xff00&&marker!==0xffda&&length>=2&&offset+2+length<bytes.length,'intestazione-jpeg-non-valida');
    offset+=2+length;
  }
  throw new Error('dimensioni-jpeg-mancanti');
}
async function http(fetcher,url,init={}){
  let response;
  try{response=await fetcher(url,{...init,redirect:'error',signal:AbortSignal.timeout(10000)});}
  catch{throw new Error('connessione-non-riuscita');}
  guard(response.ok,'http-'+response.status);
  return response;
}
async function githubRequest(fetcher,env,route,accept='application/vnd.github+json'){
  guard(typeof env.GITHUB_TOKEN==='string'&&env.GITHUB_TOKEN.length>0,'configurazione-github-assente');
  return http(fetcher,`${github}/repos/${repo}/${route}`,{headers:{authorization:`Bearer ${env.GITHUB_TOKEN}`,accept,'x-github-api-version':'2022-11-28'}});
}
async function findMergedRequest(fetcher,env,commit){
  const pulls=await (await githubRequest(fetcher,env,`commits/${commit}/pulls?per_page=10`)).json();
  guard(Array.isArray(pulls),'risposta-pr-non-valida');
  const candidates=pulls.filter(pr=>pr.merge_commit_sha===commit&&pr.base?.ref==='main');
  guard(candidates.length===1&&Number.isSafeInteger(candidates[0].number)&&candidates[0].number>0,'merge-pr-non-univoco');
  const pr=await (await githubRequest(fetcher,env,`pulls/${candidates[0].number}`)).json();
  return mergedRequest(pr,commit);
}
async function githubSource(fetcher,env,job){
  const files=await (await githubRequest(fetcher,env,`pulls/${job.pr}/files?per_page=6`)).json();
  const wanted=manifest(files,job.id);
  const snapshot=await (await githubRequest(fetcher,env,`git/trees/${job.commit}?recursive=1`)).json();
  guard(snapshot.truncated===false&&Array.isArray(snapshot.tree),'albero-git-incompleto');
  for(const path of [wanted.path,wanted.poster,...(wanted.gallery??[])].filter(Boolean)){
    const entry=snapshot.tree.find(file=>file.path===path);
    const maximum=path===wanted.path?12000:300000;
    guard(entry?.mode==='100644'&&entry.type==='blob'&&Number.isInteger(entry.size)&&
      entry.size>0&&entry.size<=maximum,'tipo-o-dimensione-file-non-ammessi');
  }
  const read=path=>githubRequest(fetcher,env,`contents/${path}?ref=${job.commit}`,'application/vnd.github.raw+json');
  const op=parse(await (await read(wanted.path)).text(),job.id);
  const gallery=galleryManifest(op,wanted);
  if(gallery.length){
    const galleryItems=[];
    for(const [i,path] of gallery.entries()){
      const bytes=Buffer.from(await (await read(path)).arrayBuffer());
      jpeg(bytes);
      guard(hash(bytes)===op.gallery[i].sha256,'impronta-galleria-errata');
      const rawUrl=`https://raw.githubusercontent.com/${repo}/${job.commit}/${path}`;
      const image=await http(fetcher,rawUrl);
      guard(image.headers.get('content-type')?.split(';')[0]==='image/jpeg'&&hash(Buffer.from(await image.arrayBuffer()))===op.gallery[i].sha256,'galleria-pubblica-non-confermata');
      galleryItems.push({url:`${origin}/${path}`,label:op.gallery[i].label});
    }
    return {...op,galleryItems};
  }
  if(wanted.poster){
    const bytes=Buffer.from(await (await read(wanted.poster)).arrayBuffer());
    jpeg(bytes);
    guard(hash(bytes)===op.poster,'impronta-locandina-errata');
    const url=`https://raw.githubusercontent.com/${repo}/${job.commit}/${wanted.poster}`;
    const image=await http(fetcher,url);
    guard(image.headers.get('content-type')?.split(';')[0]==='image/jpeg'&&hash(Buffer.from(await image.arrayBuffer()))===op.poster,'locandina-pubblica-non-confermata');
    return {...op,posterUrl:url};
  }
  return op;
}
async function login(fetcher,env){
  const {CSF_FIREBASE_API_KEY:key,CSF_EVENT_WORKER_EMAIL:email,CSF_EVENT_WORKER_PASSWORD:password,CSF_EVENT_WORKER_UID:uid}=env;
  guard(key&&email&&password&&safeId(uid),'configurazione-firebase-assente');
  const response=await http(fetcher,`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(key)}`,{
    method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
  const session=await response.json();
  guard(session.localId===uid&&typeof session.idToken==='string'&&session.idToken.length>0,'identita-firebase-errata');
  return session.idToken;
}
function firebase(fetcher,idToken){
  async function rt(path,{method='GET',tag,value}={}){
    const auth=idToken?`?auth=${encodeURIComponent(idToken)}`:'';
    const headers=method==='GET'?{'x-firebase-etag':'true'}:{'content-type':'application/json','if-match':tag};
    const response=await http(fetcher,`${database}/${path}.json${auth}`,{method,headers,body:method==='PUT'?JSON.stringify(value):undefined});
    return {value:await response.json(),tag:response.headers.get('etag')};
  }
  return {
    async get(node,id){
      const path=id===undefined?node:`${node}/${encodeURIComponent(id)}`;
      return rt(path);
    },
    async write(node,id,previous,value){
      const path=`${node}/${encodeURIComponent(id)}`;
      if(contentVersion(previous.value)===contentVersion(value))return 'gia-nello-stato-richiesto';
      guard(previous.tag,'versione-firebase-assente');
      await rt(path,{method:'PUT',tag:previous.tag,value});
      const saved=await rt(path);
      guard(contentVersion(saved.value)===contentVersion(value),'scrittura-non-verificata');
      return 'scrittura-confermata';
    },
  };
}
function records(value){
  guard(value===null||object(value),'archivio-firebase-non-valido');
  return Object.values(value??{});
}
async function publicEvents(fetcher){
  const [auto,html]=await Promise.all([
    http(fetcher,`${origin}/eventi.json`,{cache:'no-store'}).then(r=>r.json()),
    http(fetcher,`${origin}/`,{cache:'no-store'}).then(r=>r.text()),
  ]);
  guard(Array.isArray(auto),'archivio-pubblico-non-valido');
  return [...auto,...moderation.estraiEditoriali(html)];
}
function same(a,b){return moderation.corrisponde(a,b)||events.duplicate(a,b);}
async function apply(op,db,archive){
  if(Object.hasOwn(modes,op.action)){
    const register=(await db.get('moderazioneEventi')).value;
    const decisions=moderation.elenco(register);
    guard(decisions.length===records(register).length,'registro-non-valido');
    const matching=decisions.filter(existing=>moderation.corrisponde(existing,op.event));
    guard(matching.length<=1,'moderazione-ambigua');
    const match=matching[0];
    const candidates=[...archive,...records((await db.get('eventiManuali')).value)].filter(item=>moderation.corrisponde(item,op.event));
    const unique=new Map(candidates.map(item=>[moderation.chiave(item),item]));
    guard(op.action==='ripristina'?Boolean(match):unique.size===1,'evento-assente-o-ambiguo');
    const event=match??[...unique.values()][0];
    const id=moderation.chiave(event);
    guard(id,'identita-evento-non-valida');
    const previous=await db.get('moderazioneEventi',id);
    guard(contentVersion(previous.value)===op.expected,'conflitto-versione');
    const status=modes[op.action];
    const next=status===null?null:moderation.record(event,status);
    return {status:await db.write('moderazioneEventi',id,previous,next),node:'moderazioneEventi',id,value:next,event};
  }
  const manual='eventiManuali';
  const id=op.target??`gh-${hash(moderation.chiave(op.event)).slice(0,40)}`;
  const previous=await db.get(manual,id);
  if(op.action==='aggiungiGalleria'){
    guard(previous.value!==null&&contentVersion(previous.value)===op.expected,'conflitto-versione');
    guard(moderation.chiave(previous.value)===moderation.chiave(op.event),'identita-evento-non-valida');
    guard(typeof previous.value.locandinaUrl==='string'&&previous.value.locandinaUrl.length>0,'locandina-principale-assente');
    const old=previous.value.locandineExtra??[];
    guard(Array.isArray(old)&&Array.isArray(op.galleryItems)&&op.galleryItems.length===op.gallery.length&&old.length+op.galleryItems.length<=9,'galleria-non-valida');
    const next=[...old,...op.galleryItems];
    guard(next.every(item=>object(item)&&typeof item.url==='string')&&new Set(next.map(item=>item.url)).size===next.length,'immagini-duplicate');
    const value={...previous.value,locandineExtra:next};
    return {status:await db.write(manual,id,previous,value),node:manual,id,value,event:value};
  }
  if(op.action==='eliminaManuale'){
    guard(previous.value!==null&&contentVersion(previous.value)===op.expected,'conflitto-versione');
    return {status:await db.write(manual,id,previous,null),node:manual,id,value:null,event:previous.value};
  }
  if(op.action==='inserisci')guard(previous.value===null,'evento-duplicato');
  else guard(previous.value!==null&&contentVersion(previous.value)===op.expected,'conflitto-versione');
  if(moderation.chiave(previous.value)!==moderation.chiave(op.event)){
    const collection=(await db.get(manual)).value;
    records(collection);
    const others=Object.entries(collection??{}).filter(([key])=>key!==id).map(([,value])=>value);
    guard(![...archive,...others].some(event=>same(event,op.event)),'evento-duplicato');
    if(previous.value){
      const register=(await db.get('moderazioneEventi')).value;
      const decisions=moderation.elenco(register);
      guard(decisions.length===records(register).length,'registro-non-valido');
      guard(!moderation.stato(previous.value,decisions),'modifica-identita-moderata');
    }
  }
  const value={...previous.value,...op.event,
    locandinaUrl:op.posterUrl??(op.poster===null?'':previous.value?.locandinaUrl??'')};
  return {status:await db.write(manual,id,previous,value),node:manual,id,value,event:value};
}
async function run(fetcher,env,payload){
  const commit=authorize(payload,env);
  const job=await findMergedRequest(fetcher,env,commit);
  const op=await githubSource(fetcher,env,job);
  const archive=await publicEvents(fetcher);
  const token=await login(fetcher,env);
  const result=await apply(op,firebase(fetcher,token),archive);
  // Solo l'operatore autorizzato può rileggere il registro. La sincronizzazione
  // su workflow_run aggiorna la proiezione pubblica dopo le operazioni editoriali.
  const observed=await firebase(fetcher,result.node==='moderazioneEventi'?token:undefined).get(result.node,result.id);
  guard(contentVersion(observed.value)===contentVersion(result.value),'stato-salvato-non-confermato');
  return {pr:job.pr,commit:job.commit,request:job.id,action:op.action,status:result.status,
    link:events.shareUrl(result.event,new Set(),`${origin}/`)};
}
if(require.main===module){
  Promise.resolve().then(async()=>{
    const payload=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
    if(process.argv[2]==='--check-request')return validateCandidate(payload.pull_request);
    const result=await run(fetch,process.env,payload);
    console.log(JSON.stringify(result));
  }).catch(err=>{
    const code=/^[a-z0-9-]{1,65}$/.test(err.message)?err.message:'errore-interno';
    console.error(`Operazione non confermata: ${code}`);
    process.exitCode=1;
  });
}
module.exports={request,authorize,mergedRequest,manifest,contentVersion,jpeg,apply,run,firebase};
