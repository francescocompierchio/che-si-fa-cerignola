'use strict';
const assert=require('node:assert/strict');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {ref,get,set,remove}=require('firebase/database');
const newRules=require('../docs/operazioni-eventi.rules.fragment.json');
const oldModeration=require('../docs/moderazione-eventi.fragment.json');
const moderation=require('../event-moderation.js');

(async()=>{
  const prepare=value=>JSON.parse(JSON.stringify(value).replaceAll('__ADMIN_UID__','admin-test')
    .replaceAll('__EVENT_WORKER_UID__','worker-test'));
  const proposal=prepare(newRules);
  const moderationRules=prepare(oldModeration);
  moderationRules['.read']=proposal.moderazioneEventi['.read'];
  moderationRules.$key['.write']=proposal.moderazioneEventi.$key['.write'];
  moderationRules.$key.stato=proposal.moderazioneEventi.$key.stato;
  const rules={'.read':false,'.write':false,
    eventiManuali:{'.read':true,'.write':"auth != null && auth.uid === 'admin-test'",...proposal.eventiManuali},
    moderazioneEventi:moderationRules,
    segnalazioniDaApprovare:{'.read':"auth != null && auth.uid === 'admin-test'"},
    automaticiPrivati:{'.write':"auth != null && auth.uid === 'admin-test'"}};
  const env=await initializeTestEnvironment({projectId:'demo-csf-event-stats',
    database:{host:'127.0.0.1',port:9000,rules:JSON.stringify({rules})}});
  try{
    const admin=env.authenticatedContext('admin-test').database();
    const worker=env.authenticatedContext('worker-test').database();
    const user=env.authenticatedContext('user-test').database();
    const anon=env.unauthenticatedContext().database();
    const event={titolo:'Prova locale',citta:'Cerignola',luogo:'Locale di prova',dataInizio:'2090-11-02',
      dataFine:'2090-11-02',dataTesto:'Ore 22:00',indirizzoMappa:'Via di prova',descrizione:'Test',
      categoria:'Locali & Serate',inEvidenza:true,locandinaUrl:''};
    const manual='eventiManuali/fixture',key=moderation.chiave(event);
    const decision='moderazioneEventi/'+key, promoted=moderation.record(event,'evidenza');
    await assertFails(set(ref(anon,manual),event));
    await assertFails(set(ref(user,manual),event));
    await assertFails(set(ref(worker,manual),{titolo:'Dati incompleti'}));
    await assertFails(set(ref(worker,manual),{...event,inEvidenza:'true'}));
    await assertFails(set(ref(worker,'eventiManuali'),{fixture:event}));
    await assertSucceeds(set(ref(worker,manual),event));
    assert.equal((await assertSucceeds(get(ref(anon,manual)))).val().titolo,event.titolo);
    const galleryEvent={...event,locandinaUrl:'https://example.invalid/copertina.jpg',locandineExtra:Array.from({length:4},(_,i)=>({url:'https://chesifacerignola.it/locandine/prova-galleria-0'+(i+1)+'.jpg',label:'Immagine '+(i+1)}))};
    await assertFails(set(ref(anon,manual),galleryEvent));
    await assertFails(set(ref(user,manual),galleryEvent));
    await assertSucceeds(set(ref(worker,manual),galleryEvent));
    assert.deepEqual((await assertSucceeds(get(ref(anon,manual)))).val(),galleryEvent);
    await assertSucceeds(set(ref(worker,manual),{...event,titolo:'Aggiornato'}));
    await assertSucceeds(remove(ref(worker,manual)));
    await assertSucceeds(set(ref(admin,manual),{titolo:'Il titolare mantiene la gestione preesistente'}));
    await assertFails(set(ref(user,decision),promoted));
    await assertFails(set(ref(anon,decision),promoted));
    await assertFails(set(ref(worker,decision),{...promoted,privato:true}));
    await assertFails(set(ref(worker,decision),{...promoted,stato:'arbitrario'}));
    for(const state of ['evidenza','ordinario','nascosto']){
      await assertSucceeds(set(ref(worker,decision),moderation.record(event,state)));
      await assertFails(get(ref(anon,decision)));
      await assertFails(get(ref(user,decision)));
      assert.equal((await assertSucceeds(get(ref(worker,decision)))).val().stato,state);
      assert.equal((await assertSucceeds(get(ref(admin,decision)))).val().stato,state);
    }
    await assertSucceeds(remove(ref(worker,decision)));
    await assertSucceeds(set(ref(admin,decision),promoted));
    await assertFails(set(ref(worker,'automaticiPrivati/fixture'),event));
    await assertFails(get(ref(worker,'segnalazioniDaApprovare/fixture')));
    console.log('Firebase emulato: utente tecnico limitato ai due nodi; scritture pubbliche negate; admin conservato.');
  }finally{await env.cleanup();}
})().catch(err=>{console.error(err.message);process.exitCode=1;});
