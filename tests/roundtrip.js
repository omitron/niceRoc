// Run through Playwright in an isolated profile. This test replaces the active plan and stored draft.
(()=>{
 const fixture='<plan title="Test"><zlevel z="0" title="Test"/><!--Behalten--><lclist><lc id="L1" custom="ä &amp; ß"/></lclist><tklist><tk id="T1" x="0" y="0" z="0" type="straight" ori="west"/></tklist><foreign ref="T1"><data>123</data></foreign></plan>';
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const levels='<plan><zlevel title="Gleis &amp; Hof"/><zlevel z="12" title="Leer"/><zlevel z="2" title="gleis &amp; hof"/><stlist><st x="0" y="0" show="false"/></stlist><swlist><sw type="left" x="0" y="0"/><sw type="dcrossing" x="2" y="1"/></swlist><txlist><tx text="A &amp; B" cx="5" cy="1" x="0" y="3"/></txlist><tklist><tk type="buffer" z="2" x="1" y="1" ori="east"/></tklist></plan>';
 load(levels,'Ebenentest');
 const tabs=$('levels').children;
 check([...tabs].map(b=>b.textContent).join('|')==='Gleis & Hof|Leer|gleis & hof','Tabnamen');
 check(items.length===3&&map.textContent.includes('A & B'),'Sichtbarkeit');
 check(map.innerHTML.includes('M32 16L16 32'),'Linksweiche');
 check(!valid([[3,1,1,1]])&&!valid([[4,3,1,1]]),'Abmessungen');
 zoom(1.3);const view=[scale,ox,oy].join();
 tabs[1].click();check(z===12&&items.length===0,'Leere Ebene');
 tabs[2].click();check(z===2&&items.length===1,'Ebenenwechsel');
 tabs[0].click();check(view===[scale,ox,oy].join()&&doc.isEqualNode(parse(levels)),'Ansicht und XML');
 // Startup and display order are independent of stable element coordinates.
 const levelFixture='<plan><zlevel title="A" tabidx="1" custom="keep"/><!--foreign--><zlevel title="B" z="2" tabidx="0" active="true"/><tklist><tk id="T" x="0" y="0" z="2"/></tklist><fblist><fb show="false" z="0" id="F"/></fblist></plan>';
 load(levelFixture,'Ebenen verwalten');
 const levelOriginal=xml(),lines=$('levelList').children;
 const levelButton=(i,n)=>lines[i].querySelectorAll('button')[n];
 check(tabs[0].value==='2'&&z===2,'Reiterposition und Start');
 $('manageLevels').click();
 check(!levelButton(0,3).disabled&&!levelButton(1,3).disabled,'Ebenen zur Prüfung vormerken');
 function confirmLevel(id){
  check($('deleteDialog').open&&$('deleteConfirm').disabled,'Schutz vor versehentlichem Löschen');
  $('deleteInput').value='Z '+id;$('deleteInput').dispatchEvent(new Event('input'));
  $('deleteConfirm').click();
 }
 $('addLevel').click();$('cancelLevels').click();
 check(xml()===levelOriginal&&!past.length,'Ebenen abbrechen');
 $('manageLevels').click();$('addLevel').click();
 levelButton(2,1).click();
 const newName=lines[1].querySelector('input');
 newName.value=' ';newName.dispatchEvent(new Event('input'));
 check($('applyLevels').disabled,'Leerer Name');
 newName.value='Neu & Test';newName.dispatchEvent(new Event('input'));
 $('applyLevels').click();
 const organized=checkedXML(),rows=[...doc.querySelectorAll('zlevel')];
 check(z===1&&tabs[1].textContent==='Neu & Test'&&past.length===1,'Neue Ebene ausgewählt');
 check(rows.map(e=>attr(e,'z')).join()==='2,1,0'&&rows.map(e=>attr(e,'tabidx')).join()==='0,1,2','Stabile Z-IDs');
 check(attr(rows[2],'custom')==='keep'&&organized.includes('<!--foreign-->')&&doc.querySelector('tk[z="2"]'),'Fremddaten erhalten');
 historyStep(past,future);check(z===2&&xml()===levelOriginal,'Ebenen Undo');
 historyStep(future,past);check(z===1&&xml()===organized,'Ebenen Redo');
 load(organized,'Erneut geöffnet');
 check(z===1&&items.length===0,'Startebene nach Reimport');
 $('manageLevels').click();levelButton(1,3).click();$('applyLevels').click();confirmLevel(1);
 check(z===2&&items.length===1&&tabs.length===2,'Leere Startebene löschen');
 historyStep(past,future);check(z===1&&xml()===organized,'Löschen zurück');
 load('<plan><zlevel title="A" tabidx="1"/><zlevel title="B" tabidx="1" z="3"/></plan>','Reihenfolge');
 tabs[1].click();$('manageLevels').click();$('applyLevels').click();
 check(doc.querySelector('zlevel[z="3"][active="true"][tabidx="1"]')&&doc.querySelector('zlevel[z="0"][tabidx="0"]'),'Doppelte Reiterposition korrigiert');
 load('<plan><zlevel title="A"/><zlevel title="B" z="0"/></plan>','Ungültig');
 $('manageLevels').click();check($('applyLevels').disabled,'Doppelte Z-ID geschützt');$('cancelLevels').click();
 // Removing a node between two indents must survive XML serialization.
 const pretty=`<plan>
  <zlevel title="A"/>
  <zlevel z="1" title="B"/>
  <!--keep-->
  <tklist>
   <tk id="T" x="1" y="1" type="straight"/>
   <tk id="U" x="2" y="1" type="straight"/>
  </tklist>
  <foreign> A  B </foreign>
 </plan>`;
 load(pretty,'Formatiert');
 $('manageLevels').click();levelButton(1,3).click();$('applyLevels').click();confirmLevel(1);
 check(parse(checkedXML()).querySelectorAll('zlevel').length===1,'Formatierter Ebenenexport');
 selected=[items[0]];render();$('remove').click();
 const savedXML=checkedXML(),snapshot=doc.cloneNode(true);
 check(!parse(savedXML).querySelector('tk[id="T"]')&&savedXML.includes('<!--keep-->'),'Formatierter Gleisexport');
 savePoint(savedXML,'Test.xml');
 check(xmlReport().includes('Unverändert')&&doc.isEqualNode(snapshot),'Vergleich ohne Änderung am Original');
 for(const changed of [savedXML.replace(' A  B ',' A B '),savedXML.replace('<!--keep-->',''),savedXML.replace('id="U"','id="V"')]){
  check(!equalXML(parse(changed),doc),'Echte XML-Abweichung erkannt');
 }
 selected=[items[0]];render();$('replace').click();
 $('fields').querySelector('[data-piece="threeway"]').click();$('propertySave').click();
 check(parse(checkedXML()).querySelector('sw[type="threeway"]'),'Formatierter Listentausch');
 const splitPlan=`<plan><zlevel title="Hof"/><zlevel z="2" title="Hof" custom="keep"/><zlevel z="3" title="Leer"/>
 <bklist><bk id="B0" x="2" y="1"/><bk id="B2" x="2" y="1" z="2"><fbevent id="F"/></bk></bklist>
 <fblist><fb id="F" show="false" addr="42"/></fblist>
 <tklist><tk id="T" x="1" y="1" z="2" routeids="R2,Cross"/></tklist>
 <stlist><st id="R2" x="0" y="0" show="false" bka="B2" bkb="B2"/><st id="Cross" bka="B0" bkb="B2"/></stlist>
 <!--keep--><lclist><lc id="L"/></lclist><vrlist><vr id="V"/></vrlist></plan>`;
 load(splitPlan,'Einzelexport');
 const sourceXML=xml(),originalDownload=downloadXML,downloads=[];
 try{
  downloadXML=(data,name)=>downloads.push({data,name});
  $('manageLevels').click();
  for(const line of lines)line.lastElementChild.click();
  $('zipLevels').click();
  lines[1].querySelector('.importLevel').click();
  check(lines[2].querySelector('.importLevel').disabled,'Keine leere Importdatei');
  $('cancelLevels').click();
 }finally{downloadXML=originalDownload}
 check(downloads.length===5&&downloads[3].data.type==='application/zip'&&downloads[3].data.size>0,'Einzelpläne und ZIP');
 check(downloads[0].name!==downloads[1].name&&downloads[1].name==='Z2-Hof.xml','Eindeutige Dateinamen');
 check([0,1,2,4].every(i=>downloads[i].data.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<plan')),'XML-Kopf bei allen Ebenen');
 check(downloads[1].data.includes('\n      <fbevent id="F"/>')&&downloads[4].data.includes('\n    <bk '),'Einrückung für Einzelplan und RocView');
 const drawing=parse(downloads[4].data);
 check(drawing.querySelectorAll('plan > * > *').length===2&&!drawing.querySelector('vrlist,lclist,stlist,fb,fbevent,zlevel,[routeids]'),'Import nur sichtbare Symbole');
 check(drawing.querySelector('bk[id^="NR_B2_"][z="0"]')&&drawing.querySelector('tk[x="1"][y="1"]'),'Neue IDs und Positionen');
 check(parse(downloads[1].data).querySelector('vr[id="V"]'),'Variable im Arbeitsplan erhalten');
 const [zero,two,three]=downloads.slice(0,3).map(file=>parse(file.data));
 check(zero.querySelector('bk[id="B0"]')&&!zero.querySelector('fb,st,tk,bk[id="B2"]'),'Nur Ebene 0');
 check(two.querySelectorAll('zlevel').length===1&&two.querySelector('zlevel[z="0"][active="true"][custom="keep"]'),'Einzelne Startebene');
 check(two.querySelector('bk[id="B2"][z="0"]')&&two.querySelector('fb[id="F"][addr="42"]')&&two.querySelector('tk[z="0"][routeids="R2"]'),'Versteckte Melder und lokale Fahrstraßen');
 check(two.querySelectorAll('st').length===1&&two.querySelector('st[id="R2"]')&&two.querySelector('lc[id="L"]')&&downloads[1].data.includes('<!--keep-->'),'Fremddaten im Einzelplan');
 check(!three.querySelector('bk,fb,st,tk')&&three.querySelector('zlevel[title="Leer"]'),'Leere Ebene separat');
 check(xml()===sourceXML&&!past.length&&z===0&&!dirty,'Gesamtplan bleibt unangetastet');
 const groupPlan='<plan><zlevel title="A"/><zlevel z="1" title="B"/><bklist><bk x="5" y="5" id="B1" ori="east" locid="L"><fbevent id="F"/></bk></bklist><swlist><sw id="S" type="right" x="4" y="5" addr1="3"/></swlist><tklist><tk id="T" x="4" y="6" type="curve" ori="north"/><tk id="S_Kopie1" x="5" y="5" z="1"/></tklist><foreign ref="S"/></plan>';
 load(groupPlan,'Gruppe');
 const initial=xml();
 const [oldScale,oldOx,oldOy]=[scale,ox,oy];
 selected=[items[1]];scale=25;
 for(const x of [2,map.clientWidth-scale-2]){
  for(const y of [2,map.clientHeight-scale-2]){
   ox=x-4*scale;oy=y-5*scale;render();
   const m=map.getBoundingClientRect(),bar=$('group').getBoundingClientRect();
   check(bar.left>=m.left&&bar.right<=m.right&&bar.top>=m.top&&bar.bottom<=m.bottom,'Werkzeugleiste im Plan');
   check(bar.bottom<=m.top+y||bar.top>=m.top+y+scale,'Auswahl frei');
  }
 }
 [scale,ox,oy]=[oldScale,oldOx,oldOy];render();
 $('precise').click();
 $('offsetX').value='1';updateOffset();
 check(stage.bad&&$('apply').disabled,'Exakte Verschiebung blockiert');
 $('offsetX').value='-2';$('offsetY').value='1';updateOffset();
 check(!stage.bad&&xml()===initial,'Exakte Vorschau');
 $('apply').click();
 check(xy(items[1]).join()==='2,6','Exakte Verschiebung');
 $('history').click();$('steps').lastElementChild.click();
 check(xml()===initial&&future.length===1,'Verlauf zurück');
 $('history').click();$('steps').firstElementChild.click();
 check(xy(items[1]).join()==='2,6','Verlauf vor');
 historyStep(past,future);

 selected=items.slice();render();
 check(referenced(selected).includes('S'),'Verweisprüfung');
 $('remove').click();check(xml()===initial&&$('deleteDialog').open&&$('deleteConfirm').hidden,'Löschschutz');$('deleteCancel').click();
 $('flipX').click();
 check(stage&&!stage.bad&&xml()===initial,'Vorschau');
 check(attr(stage.nodes[1],'type')==='left'&&angle(stage.nodes[1])===0&&xy(stage.nodes[1])[0]===8,'Spiegeln Weiche');
 check(angle(stage.nodes[2])===0&&angle(stage.nodes[0])===0,'Spiegeln Kurve und Block');
 $('apply').click();check(past.length===1&&attr(items[1],'addr1')==='3','Spiegeln übernehmen');
 historyStep(past,future);check(xml()===initial,'Spiegeln zurück');
 selected=items.slice();
 transform('flipY');check(angle(stage.nodes[1])===2&&angle(stage.nodes[2])===2,'Vertikal');
 $('abort').click();check(xml()===initial,'Abbruch');
 transform('rotate');
 check(size(stage.nodes[0]).join()==='1,4'&&angle(stage.nodes[1])===3,'Drehung');
 for(let i=0;i<3;i++)transform('rotate');
 check(stage.nodes.every((e,i)=>rect(e).join()===rect(items[i]).join()&&angle(e)===angle(items[i])),'Vier Drehungen');
 $('abort').click();
 const savedConfirm=window.confirm;
 try{
  window.confirm=()=>false;
  copyGroup();check(!clipboard.length,'Kopie abbrechen');
  window.confirm=()=>true;
  copyGroup(true);translate(stage.nodes,-1,-1);checkStage();check(stage.bad&&$('apply').disabled,'Duplikat blockiert');
  applyStage();check(xml()===initial,'Keine Teilkopie');
  $('abort').click();
  switchLevel(1);$('paste').click();
  check(stage.copy&&!stage.nodes[0].hasAttribute('locid')&&!stage.nodes[0].children.length&&!stage.nodes[1].hasAttribute('addr1'),'Nur Geometrie');
  check(attr(stage.nodes[1],'id')==='S_Kopie2','ID eindeutig');
  const oldCapture=map.setPointerCapture;
  map.setPointerCapture=()=>{};
  try{
   const [left,top]=bounds(stage.nodes);
   const at=(x,y)=>({pointerId:1,button:0,clientX:map.getBoundingClientRect().left+ox+(x+.5)*scale,clientY:map.getBoundingClientRect().top+oy+(y+.5)*scale});
   map.onpointerdown(at(left,top));map.onpointermove(at(10,10));map.onpointercancel();
   check(bounds(stage.nodes).slice(0,2).join()===[left,top].join(),'Abbruch Vorschau');
   map.onpointerdown(at(left,top));map.onpointermove(at(10,10));map.onpointerup(at(10,10));
   check(bounds(stage.nodes).slice(0,2).join()==='10,10'&&xml()===initial,'Vorschau verschieben');
  }finally{map.setPointerCapture=oldCapture}
  $('apply').click();
  check(items.length===4&&selected.length===3&&selected.every(e=>attr(e,'z')==='1'),'Ebenenübergreifend');
  historyStep(past,future);check(xml()===initial,'Einfügen zurück');
 }finally{window.confirm=savedConfirm}
 const propertyPlan='<plan><bklist><bk id="B" x="1" y="1" custom="yes"><fbevent id="F" from="all-reverse" byroute="R" action="in" use_timer2="true"/><!--keep--></bk><bk id="B2" x="1" y="7"/></bklist><fblist><fb id="F" x="5" y="1" addr="1"/><fb id="G" x="6" y="1" addr="2"/></fblist><tklist><tk id="T" x="1" y="2" blockid="B"/></tklist><swlist><sw id="S" x="2" y="2" type="left"/></swlist><sglist><sg id="A" x="3" y="2" type="light"/></sglist><txlist><tx id="L" text="Test" x="7" y="3" cx="4"/></txlist></plan>';
 load(propertyPlan,'Eigenschaften');
 const baseline=xml();
 function inspect(id){
  selected=items.filter(e=>attr(e,'id')===id);render();$('propertiesOpen').click();
  check(stage?.properties&&!$('properties').hidden,'Panel '+id);
 }
 function edit(key,value){
  const field=stage.fields.find(f=>f.key===key).input;
  field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}));
 }
 const outside=()=>$('info').click();
 inspect('S');$('propertyTitle').click();check(stage?.properties,'Klick im Panel');
 outside();check(!stage&&$('properties').hidden&&xml()===baseline,'Außenklick ohne Änderung');
 inspect('S');edit('port1','-1');outside();check(stage?.bad,'Ungültige Eingabe behalten');
 $('propertyCancel').click();
 inspect('L');edit('text','Entwurf');outside();$('levels').firstElementChild.click();
 check(stage?.properties&&attr(stage.nodes[0],'text')==='Entwurf','Entwurf behalten');
 edit('text','Test');outside();check(!stage&&!past.length,'Zurückgesetzte Eingabe schließen');
 let prompts=0;
 try{
  window.confirm=()=>{prompts++;return false};
  $('remove').click();
  check(!prompts&&!doc.querySelector('tx')&&past.length===1,'Direkt löschen');
  historyStep(past,future);check(xml()===baseline,'Löschen zurück');
 }finally{window.confirm=savedConfirm}
 inspect('B');edit('id','Andere');check(stage.bad,'Benutzte ID');
 edit('id','B');edit('ori','north');check(stage.bad,'Block kollidiert');
 edit('ori','west');edit('desc','A & B');edit('len','300');edit('event0','G');
 check(!stage.bad&&xml()===baseline,'Vorschau unverändert');
 $('propertySave').click();
 check(past.length===1&&doc.querySelector('bk[custom="yes"][len="300"] > fbevent[id="G"][from="all-reverse"][byroute="R"][use_timer2="true"]')&&xml().includes('<!--keep-->'),'Blockzuordnung');
 historyStep(past,future);check(xml()===baseline,'Eigenschaften zurück');
 inspect('B2');edit('enter','F');edit('in','G');$('propertySave').click();
 check(selected[0].querySelectorAll('fbevent').length===2,'Neue Blockmelder');
 inspect('S');edit('id','T');check(stage.bad,'Doppelte ID');
 edit('id','S2');edit('port1','-1');check(stage.bad,'Portbereich');
 edit('port1','3');edit('addr1','5');edit('type','right');$('propertySave').click();
 check(doc.querySelector('sw[id="S2"][type="right"][addr1="5"][port1="3"]'),'Weiche');
 inspect('F');edit('addr','2');check($('propertyError').textContent.includes('G'),'Adresswarnung');
 edit('addr','4');edit('blockid','B');$('propertySave').click();
 check(doc.querySelector('fb[addr="4"][blockid="B"]'),'Melder');
 inspect('T');edit('type','curve');edit('ori','east');edit('blockid','B2');$('propertySave').click();
 check(doc.querySelector('tk[type="curve"][ori="east"][blockid="B2"]'),'Gleis');
 inspect('A');edit('type','semaphore');edit('addr1','9');$('propertySave').click();
 check(doc.querySelector('sg[type="semaphore"][addr1="9"]'),'Signal');
 const beforeText=xml();
 inspect('L');edit('text','<b>Hallo & Test</b>');edit('pointsize','16');edit('center','true');
 check(map.textContent.includes('<b>Hallo & Test</b>')&&!map.querySelector('b'),'Textvorschau');
 $('propertyCancel').click();check(xml()===beforeText,'Abbrechen');
 window.onkeydown({target:map,key:'ArrowRight',preventDefault(){}});
 check(xy(selected[0])[0]===8,'Pfeiltaste');
 const validationPlan='<plan><zlevel title="A"/><zlevel z="3" title="B"/><bklist><bk id="B" x="0" y="0"><fbevent id="Missing"/></bk></bklist><swlist><sw id="Bad" x="6" y="5" z="3" type="left" ori="up" addr1="1" addr2="1"/></swlist><fblist><fb id="F" x="6" y="0" addr="2"/><fb id="F" x="8" y="0" z="3" addr="2" blockid="Unknown"/></fblist></plan>';
 load(validationPlan,'ÄÖ.xml');
 check(suggestedName()==='ÄÖ.xml'&&parse(checkedXML()).isEqualNode(parse(validationPlan)),'Dateiname und XML');
 const messages=diagnostics().map(i=>i.message);
 for(const msg of ['Doppelte ID','Gleiche Adresse wie F','Block fehlt · Unknown','Melder fehlt · Missing','Ungültige Weichenrichtung','Beide Weichenantriebe am selben Ausgang','Offene Enden · 2'])check(messages.includes(msg),msg);
 $('inspect').click();
 const issue=[...$('issues').children].find(e=>e.textContent.includes('Weichenrichtung'));
 issue.click();
 check(z===3&&attr(selected[0],'id')==='Bad'&&parse(validationPlan).isEqualNode(doc),'Prüfpunkt öffnen');
 change(()=>selected[0].setAttribute('ori','west'));
 check(xmlReport().includes('swlist')&&!xmlReport().includes('bklist'),'XML-Vergleich');
 const verified=checkedXML();savePoint(verified,'Kopie.xml');
 check(!dirty,'Gespeicherter Stand');
 historyStep(past,future);check(dirty,'Rückgängig nach Speichern');
 historyStep(future,past);check(!dirty,'Wiederholen nach Speichern');
 load(fixture,'Testkopie');
 const event=(x,y)=>{
  const b=map.getBoundingClientRect();
  return {pointerId:1,button:0,clientX:b.left+ox+(x+.5)*scale,clientY:b.top+oy+(y+.5)*scale};
 };
 const errors=[],onError=e=>errors.push(e.message);
 window.addEventListener('error',onError);
 const capture=map.setPointerCapture;
 map.setPointerCapture=()=>{};
 function drag(x,y,a,b){
  map.onpointerdown(event(x,y));map.onpointermove(event(a,y));map.onpointerup(event(a,b));
 }
 try{
  function tap(x,y,time,pointerType='mouse'){
   const e={...event(x,y),timeStamp:time,pointerType};
   map.onpointerdown(e);map.onpointerup(e);
   map.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  }
  for(const type of ['mouse','touch']){
   tap(0,0,100,type);check(!stage,'Einfachklick');
   tap(0,0,300,type);check(stage?.properties&&!$('properties').hidden,'Doppelklick '+type);
   edit('id','Neu');tap(3,3,420,type);check(stage?.properties,'Entwurf behalten');
   edit('id','T1');drag(3,3,4,4);check(stage?.properties,'Verschieben bleibt offen');
   tap(3,3,700,type);check(!stage&&$('properties').hidden,'Außentipp '+type);
   tap(0,0,1000,type);tap(0,0,1900,type);check(!stage,'Langsame Klicks');
   cancel();
  }
  // Connected movement: both outside anchors stay fixed. Only the plain
  // tracks between them and the selection may be shortened or extended.
  const span=`<plan><zlevel title="A"/><zlevel title="B" z="1"/>
   <tklist><tk id="l1" x="2" y="4"/><tk id="l2" x="3" y="4"/>
   <tk id="r1" x="8" y="4"/><tk id="r2" x="9" y="4" clone="false" copy="false" pre_move_x="9" pre_move_y="4" pre_move_z="0"/>
   <tk z="1" id="other" x="8" y="4"/></tklist>
   <fblist><fb id="L" x="1" y="4" addr="10"/><fb id="R" x="10" y="4" addr="11"/></fblist>
   <bklist><bk id="station" x="4" y="4" custom="keep"><fbevent id="L"/></bk></bklist></plan>`;
  load(span,'Nachführen');const spanBefore=xml();
  const intact=()=>{
   const net=railNetwork(items);
   return net.ends.filter(p=>railStatus(p,net)!=='joined').length===2&&valid(items.map(e=>rect(e)),items);
  };
  for(const dx of [-3,3])for(const dy of [-3,3]){
   load(empty,'Diagonal');
   document.querySelector('[data-tool=diagonal]').click();
   drag(4,4,4+dx,4+dy);
   check(items.length===7&&items.every(e=>attr(e,'type')==='curve')&&intact()&&past.length===1,'Diagonal '+dx+','+dy);
   const exported=checkedXML();
   historyStep(past,future);check(!items.length,'Undo diagonal');
   historyStep(future,past);check(intact(),'Redo diagonal');
   load(exported,'Diagonal XML');check(items.length===7&&intact(),'Diagonal XML');
   load(empty,'Smart curve');
   change(()=>{place('straight',4+Math.sign(dx),4,0);place('straight',4,4+Math.sign(dy),1);place('straight',4,4,0,'keep')});
   choose('curve');tap(4,4,50,'touch');
   check(intact()&&doc.querySelector('tk[id="keep"][type="curve"]'),'Snap on replacement '+dx+','+dy);
   historyStep(past,future);check(attr(items[2],'type')==='straight','Undo smart curve');
   load(empty,'Corner gap');
   change(()=>{place('straight',4+Math.sign(dx),4,0);place('straight',4,4+Math.sign(dy),1)});
   choose('curve');tap(4,4,50);
   check(intact()&&items.length===3,'Smart corner '+dx+','+dy);
  }
  load(empty,'Extend diagonal');
  choose('curve');tap(3,3,100);tap(3,4,300);tap(4,4,500);
  check(intact()&&items.map(angle).join()==='0,2,0','Continue diagonal on tap');
  load(empty,'Diagonal links');
  change(()=>{place('straight',1,2,0,'A');place('straight',6,5,0,'B')});
  choose('select');tap(2,2,100);
  $('pieceList').querySelector('[data-piece=diagonal]').click();
  drag(2,2,5,5);
  check(items.length===9&&intact(),'Snap diagonal to horizontal neighbors');
  const beforeCollision=xml();
  drag(1,1,6,6);check(xml()===beforeCollision,'No overwrites in diagonal drag');
  load(span,'Nachführen');
  selected=[doc.querySelector('bk')];render();$('followTracks').click();
  check(selected.length===1,'Auswahl beim Einschalten behalten');
  drag(5,4,7,4);
  check(stage?.route?.count===2&&stage.route.tracks.length===4&&!stage.bad&&xml()===spanBefore,'Beidseitige Vorschau');
  $('abort').click();check(!stage&&xml()===spanBefore&&!past.length,'Nachführen abbrechen');
  drag(5,4,7,4);$('apply').click();
  check(intact()&&past.length===1&&doc.querySelector('bk[x="6"][custom="keep"] > fbevent[id="L"]')&&doc.querySelector('tk[z="1"][x="8"]'),'Verlängern, kürzen und Metadaten');
  const movedSpan=checkedXML();
  historyStep(past,future);check(xml()===spanBefore,'Nachführen Undo');
  historyStep(future,past);check(xml()===movedSpan,'Nachführen Redo');
  historyStep(past,future);
  drag(4,4,7,4);check(!stage&&xml()===spanBefore,'Kein Überschreiben des Melders');
  drag(5,4,5,6);
  check(stage&&!stage.bad&&stage.route.tracks.filter(e=>attr(e,'type')==='curve').length===4,'Parallel verschieben');
  $('apply').click();check(intact(),'Parallel angeschlossen');
  historyStep(past,future);
  selected=[doc.querySelector('bk')];render();$('precise').click();
  $('offsetX').value='1';$('offsetX').dispatchEvent(new Event('input'));
  check(stage.route.dx===1&&!stage.bad,'Exakter Versatz mit Anschlüssen');
  $('apply').click();check(intact()&&doc.querySelector('bk[x="5"]'),'Exakte Position');
  historyStep(past,future);
  selected=[doc.querySelector('bk')];render();
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
  check(stage?.route?.dx===1,'Tastatur mit Anschlüssen');$('abort').click();
  load(span.replace('</plan>','<foreign ref="r1"/></plan>'),'Geschützt');
  drag(4,4,5,4);check(!stage&&!past.length,'Verknüpftes Gleis bleibt stehen');
  load(span.replace('id="r1"','id="r1" blockid="station"'),'Konfiguriert');
  drag(4,4,5,4);check(!stage&&!past.length,'Konfiguriertes Gleis bleibt stehen');
  load('<plan><fblist><fb id="A" x="1" y="3"/><fb id="B" x="2" y="3"/><fb id="C" x="3" y="3"/></fblist><txlist><tx id="obstacle" x="5" y="3"/></txlist></plan>','Gruppe');
  drag(2,2,3,4);check(selected.length===2,'Gruppe markiert');
  drag(2,3,8,3);
  check(stage?.route?.count===1&&!stage.bad&&stage.route.tracks.length>6,'Gruppe um Hindernis führen');
  $('apply').click();check(intact()&&past.length===1&&doc.querySelector('fb[id="C"][x="9"]')&&doc.querySelector('tx[x="5"]'),'Gruppe verbunden');
  load('<plan><tklist><tk id="a" x="1" y="1"/><tk id="b" x="5" y="1"/></tklist></plan>','Einrasten');
  const edge=event(3,1);edge.clientX-=scale*.42;
  map.onpointerdown(event(5,1));map.onpointermove(edge);map.onpointerup(edge);
  check(stage?.route?.dx===-3,'An freiem Anschluss einrasten');$('abort').click();
  load(empty,'Dreiweg nachführen');
  place('threeway',6,6,0,'W');
  for(const [d,[dx,dy]] of vectors.entries()){
   for(let i=1;i<5;i++)place('straight',6+i*dx,6+i*dy,d%2);
   place('fb',6+5*dx,6+5*dy,d%2,'End'+d);
  }
  refresh();fit();
  const junctionBefore=xml();
  drag(6,6,7,7);
  check(stage?.route?.count===4&&!stage.bad,'Vier Weichenanschlüsse');
  $('apply').click();
  const junction=railNetwork(items);
  check(junction.ends.filter(p=>railStatus(p,junction)!=='joined').length===4&&valid(items.map(e=>rect(e)),items),'Weiche vollständig verbunden');
  historyStep(past,future);
  check(xml()===junctionBefore,'Weiche in einem Schritt zurück');
  map.onpointerdown(event(6,6));map.onpointermove(event(7,7));
  map.onpointerdown({...event(2,2),pointerId:2});
  map.onpointerup({...event(2,2),pointerId:2});map.onpointerup(event(7,7));
  check(!stage&&!gesture&&xml()===junctionBefore,'Zweiter Finger verwirft Verschiebung');
  load('<plan><fblist><fb id="A" x="1" y="3"/><fb id="B" x="2" y="3"/></fblist><txlist><tx id="block" x="4" y="3"/></txlist></plan>','Weg blockiert');
  drag(2,3,5,3);
  check(!stage&&!past.length&&$('notice').textContent.includes('Kein freier Weg'),'Blockierter Anschluss bleibt unverändert');
  $('followTracks').click();
  // Neither tabidx nor digits in the title identify a level. Missing z means 0.
  const multi='<plan><zlevel title="yard" active="true" tabidx="1"/><zlevel title="Level 12" z="1" tabidx="1"/><zlevel title="Yard" z="2" tabidx="-1"/><zlevel title="Level 1" z="3" tabidx="-1"/></plan>';
  load(multi,'Ebenenexport');
  const markers=['straight','curve','threeway','buffer'];
  markers.forEach((type,i)=>{
   tabs[i].click();choose('select');tap(2,2,100);
   $('pieceList').querySelector('[data-piece="'+type+'"]').click();tap(2,2,200);
  });
  tabs[1].click();
  load(checkedXML(),'Ebenenimport');
  const headers=parse(multi).querySelectorAll('zlevel');
  check(tabs.length===4,'Alle Ebenen exportiert');
  markers.forEach((type,i)=>{
   tabs[i].click();
   check(headers[i].isEqualNode(doc.querySelectorAll('zlevel')[i]),'Ebenendaten '+i);
   check(z===i&&items.length===1&&xy(items[0]).join()==='2,2'&&attr(items[0],'type')===type,'Gleiche Position auf Ebene '+i);
  });
  // Screenshot: west arm ends at (3,1), south arm starts at (4,2).
  const gap='<plan><tklist><tk id="A" type="straight" x="3" y="1" custom="keep"/><tk id="B" type="straight" ori="north" x="4" y="2"/></tklist></plan>';
  load(gap,'Menü');
  tap(4,1,100,'touch');
  check(!$('cellMenu').hidden&&$('smart').textContent.includes('Kurve'),'Menü an Ecklücke');
  $('smart').click();
  check(stage?.connection&&stage.nodes.length===1&&angle(stage.nodes[0])===0,'Kurve aus Menü');
  $('apply').click();check(items.length===3&&past.length===1&&!selected.length,'Menü übernehmen');
  historyStep(past,future);
  tap(4,1,800,'mouse');
  check($('pieceList').querySelectorAll('button .pieceIcon').length===replacements.length+1&&$('pieceList').querySelector('[data-piece=diagonal]'),'Alle Werkzeuge');
  $('pieceList').querySelector('[data-piece="curve"]').click();
  check(!stage&&!cellMenu&&tool==='curve'&&!past.length,'Kurvenwerkzeug aktiv');
  $('turn').click();tap(4,1,850);tap(5,1,900);
  check(items.length===4&&items.slice(-2).every(e=>angle(e)===3)&&past.length===2,'Kurven fortlaufend gedreht');
  historyStep(past,future,2);choose('select');
  tap(5,2,1000,'mouse');$('closeCell').click();check($('cellMenu').hidden,'Menü schließen');
  drag(0,0,6,3);check(!cellMenu&&selected.length===2,'Rahmen statt Menü');
  load('<plan><tklist><tk id="A" x="1" y="1"/><tk id="B" x="5" y="4" ori="north"/></tklist></plan>','Lange Ecke');
  tap(5,1,1200,'mouse');$('smart').click();
  check(stage?.nodes.length===6&&stage.nodes.filter(e=>attr(e,'type')==='curve').length===1,'Mehrere freie Felder');
  $('apply').click();
  const longNet=railNetwork(items);
  check(longNet.ends.filter(p=>railStatus(p,longNet)==='open').length===2,'Lange Ecke durchgehend');
  load('<plan><tklist><tk id="A" x="1" y="1"/><tk id="B" x="6" y="1"/></tklist><txlist><tx x="4" y="1" text="Stopp"/></txlist></plan>','Keine Überschreibung');
  tap(3,1,1400,'mouse');$('smart').click();
  check(!stage&&tool==='connect'&&!past.length,'Kein Vorschlag durch Hindernis');
  load(gap,'Lücke');choose('connect');
  const unjoined=xml();
  const border=[ox+4*scale,oy+1.5*scale];
  check(connectionCell([border[0]+2,border[1]]).join()==='3,1'&&connectionCell([border[0]-2,border[1]]).join()==='3,1','Endmarke beidseitig');

  drag(4,1,4,1);
  check(stage?.connection&&stage.nodes.length===1&&angle(stage.nodes[0])===0&&attr(stage.nodes[0],'type')==='curve','Ecklücke');
  check(xml()===unjoined,'Vorschau ohne Änderung');
  $('apply').click();check(items.length===3&&past.length===1&&ports(items[2]).every(p=>railStatus(p,railNetwork(items))==='joined'),'Ecke übernehmen');
  historyStep(past,future);check(xml()===unjoined,'Verbindung zurück');
  drag(3,1,3,1);drag(4,2,4,2);check(stage?.nodes.length===1,'Zwei Enden wählen');
  $('abort').click();check(xml()===unjoined,'Verbindung abbrechen');
  drag(4,2,3,1);check(stage?.nodes.length===1,'Rückwärts ziehen');
  $('abort').click();
  for(let i=0;i<4;i++){
   const sides=[(4-i)%4,(7-i)%4];
   check(pieceFor(...sides).join()==='curve,'+i&&pieceFor(...sides.reverse()).join()==='curve,'+i,'Kurve '+i);
  }
  load('<plan><tklist><tk id="A" x="1" y="2" type="buffer" ori="east"/><tk id="B" x="7" y="2" type="buffer" ori="west"/></tklist><txlist><tx x="4" y="2" text="Hindernis"/></txlist></plan>','Umweg');
  choose('connect');drag(1,2,7,2);
  check(stage?.nodes.length===7&&!stage.bad,'Freier Umweg');
  $('apply').click();
  const linked=railNetwork(items);
  check(linked.ends.every(p=>railStatus(p,linked)==='joined'),'Umweg durchgehend');
  load('<plan><tklist><tk id="W" x="0" y="1"/><tk id="E" x="2" y="1"/><tk id="N" x="1" y="0" ori="north"/></tklist></plan>','Abzweig');
  choose('connect');drag(1,1,1,1);check(!stage&&items.length===3,'Keine stille Weiche');
  load(gap,'Ersetzen');
  function substitute(id,tag,variant){
   selected=items.filter(e=>attr(e,'id')===id);render();$('replace').click();
   $('fields').querySelector('[data-piece="'+(variant||tag)+'"]').click();
  }
  for(const hand of ['left','right'])for(const r of [0,1,2,3]){
    load(empty,'Diagonal turnout');
    change(()=>place('curve',3,3,r,'T'));
    const expected=(r+(hand==='left'?3:0))%4;
    substitute('T','sw',hand);
    check(angle(stage.nodes[0])===expected,'Smart replacement '+hand+r);
    $('propertyCancel').click();
    choose(hand);tap(3,3,200,'touch');
    check(items.length===1&&angle(items[0])===expected&&attr(items[0],'type')===hand,'Smart tap '+hand+r);
    historyStep(past,future);
    choose(hand);$('turn').click();drag(2,2,3,3);
    check(angle(items[0])===(r+(hand==='left'?0:3))%4&&attr(items[0],'type')!==hand,'Alternate '+hand+r);
  }
  // The two adjacent right turnouts in the reported broken diagonal.
  load('<plan><tklist><tk id="A" x="4" y="6" type="curve" ori="south"/><tk id="B" x="5" y="4" type="curve" ori="north"/></tklist><swlist><sw id="L" x="4" y="5" type="right" ori="north"/><sw id="R" x="5" y="5" type="right" ori="north" addr1="34"/></swlist></plan>','Repair turnout');
  const broken=xml();
  choose('right');tap(5,5,100,'touch');
  check(doc.querySelector('sw[id="R"][ori="south"][addr1="34"]')&&doc.querySelector('sw[id="L"][ori="north"]'),'Repair in place');
  const repaired=railNetwork(items);
  check(repaired.ends.filter(p=>railStatus(p,repaired)==='joined').length===6,'Three joints across adjacent turnouts');
  historyStep(past,future);check(xml()===broken,'Undo repair');
  const slope='<plan><tklist><tk id="T" x="4" y="4" type="curve" ori="east"/><tk id="U" x="5" y="4" type="curve" ori="west"/><tk id="V" x="5" y="5" type="curve" ori="east"/></tklist></plan>';
  for(const protectedTrack of [false,true]){
    load(protectedTrack?slope.replace('</plan>','<foreign ref="T"/></plan>'):slope,'Downward turnout');
    const oldSlope=xml();
    choose('left');$('turn').click();$('turn').click();tap(5,4,50,'touch');
    if(protectedTrack)check(!past.length&&xml()===oldSlope,'Protect linked neighbor');
    else{
      check(doc.querySelector('sw[x="4"][y="4"][type="left"][ori="north"]')&&doc.querySelector('tk[id="U"]'),'Touch downward branch');
      historyStep(past,future);check(xml()===oldSlope,'Undo adjacent placement');
    }
  }
  load(empty,'Empty corner');
  change(()=>{place('straight',3,4,0);place('straight',4,3,1)});
  choose('right');tap(4,4,100,'touch');
  check(angle(items[2])===3,'Empty diagonal gap uses common end');
  load(empty,'Horizontal');
  change(()=>place('straight',2,2,0,'T'));
  choose('right');tap(2,2,400);
  check(angle(items[0])===0,'Horizontal turnout');
  historyStep(past,future);
  choose('right');$('turn').click();tap(2,2,500);
  check(angle(items[0])===2,'Opposite horizontal turnout');
  load(gap,'Ersetzen');
  substitute('A','tk','curve');$('propertySave').click();
  check(attr(selected[0],'id')==='A'&&attr(selected[0],'custom')==='keep'&&attr(selected[0],'type')==='curve','Gleistausch');
  historyStep(past,future);
  substitute('B','fb','');check(angle(stage.nodes[0])===1,'Ausrichtung behalten');
  $('propertySave').click();
  check(doc.querySelector('fblist > fb[x="4"][y="2"]')&&!doc.querySelector('tk[id="B"]')&&items.length===2,'Listentausch');
  historyStep(past,future);check(xml()===unjoined,'Tausch zurück');
  substitute('A','sw','threeway');$('propertySave').click();
  check(ports(selected[0]).length===4&&attr(selected[0],'type')==='threeway','Dreiwegweiche');
  editProperties();
  for(const key of ['addr2','port2']){
   const input=$('fields').querySelector('[name="'+key+'"]');
   input.value='7';input.dispatchEvent(new Event('input'));
  }
  $('propertySave').click();
  const beforeDrop=xml(),switchID=attr(selected[0],'id');
  drag(3,1,4,2);
  check(items.length===1&&attr(items[0],'id')===switchID&&attr(items[0],'port2')==='7'&&xy(items[0]).join()==='4,2','Verschieben ersetzt Ziel');
  historyStep(past,future);check(xml()===beforeDrop,'Beide Objekte wiederherstellen');
  historyStep(future,past);check(items.length===1&&parse(xml()).querySelector('sw[type="threeway"][addr2="7"]'),'Dreiweg XML');
  load(empty,'Fortlaufend');tap(1,1,2000,'touch');
  $('pieceList').querySelector('[data-piece="straight"]').click();
  check(!items.length&&!stage&&document.querySelector('[data-tool="straight"].active'),'Gleiswerkzeug wie Werkzeugleiste');
  drag(1,1,4,1);drag(5,1,7,3);tap(8,3,2400,'touch');
  check(items.length===10&&past.length===3&&tool==='straight'&&items.filter(e=>attr(e,'type')==='curve').length===1,'Gerade, L und Einzelgleis');
  historyStep(past,future);check(items.length===9&&tool==='straight','Nur letzter Zug zurück');
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
  check(tool==='select','Zeichnen beenden');
  const specialTypes={outputButton:{toggleswitch:'false',showid:'true'},outputToggle:{toggleswitch:'true',showid:'true'},decoderSymbol:{show:'true'},levelCrossing:{type:'accessory',accnr:'10'},blockState:{type:'light',signal:'blockstate'},sensorBlock:{embeddedfb:'true'},statusBlock:{embeddedstate:'true'},combinedBlock:{embeddedfb:'true',embeddedstate:'true'},virtualBlock:{virtual:'true'},stagingBlock:{},turntable:{traverser:'false'},traverser:{traverser:'true'},building:{type:'accessory',accnr:'51'}}
  for(const [tag,variant] of replacements){
   load(empty,'Werkzeuge');tap(1,1,2500);
   $('pieceList').querySelector('[data-piece="'+(variant||tag)+'"]').click();
   tap(1,1,2600);tap(6,1,2700);
   const expected=specialTypes[variant]??(variant?{type:variant}:{})
   check(items.length===2&&items.every(e=>e.tagName===tag&&Object.entries(expected).every(([key,v])=>attr(e,key)===v)&&(!specialTypes[variant]||attr(e,'type')!==variant)),'Mehrfach setzen '+(variant||tag));
   if(variant==='crossing'){tap(2,1,2800);check(items.length===2,'Kreuzung belegt zwei Felder')}
   if(tag==='tx')check(attr(items[0],'text')==='Text','Textvorgabe');
  }
  load(gap,'Ersetzen per Klick');
  document.querySelector('[data-tool="curve"]').click();$('turn').click();
  tap(3,1,2800);
  check(!stage&&tool==='curve'&&items.length===2&&past.length===1&&doc.querySelector('tk[id="A"][x="3"][y="1"][type="curve"][ori="south"][custom="keep"]'),'Kurve per Klick am Ziel');
  tap(4,2,2900,'touch');
  check(past.length===2&&doc.querySelectorAll('tk[type="curve"][ori="south"]').length===2,'Mehrfach ersetzen per Touch');
  historyStep(past,future,2);check(xml()===unjoined,'Klicktausch zurück');
  choose('select');tap(2,1,2950);$('pieceList').querySelector('[data-piece="right"]').click();
  tap(3,1,2960,'touch');
  check(tool==='right'&&items.length===2&&doc.querySelector('sw[type="right"][x="3"][y="1"]')&&!doc.querySelector('tk[id="A"]'),'Weiche per Menü auf Gleis');
  choose('straight');tap(3,1,2970);
  check(items.length===2&&!doc.querySelector('sw')&&doc.querySelector('tk[type="straight"][x="3"][y="1"]'),'Gerade per Klick');
  const beforeRun=xml();drag(3,1,6,1);
  check(xml()===beforeRun,'Gleiszug ersetzt kein Startfeld');
  load(fixture,'Verknüpft');choose('curve');tap(0,0,2980);
  check(doc.querySelector('tk[id="T1"][type="curve"]')&&doc.querySelector('foreign[ref="T1"]'),'Verknüpfte ID bleibt erhalten');
  choose('left');tap(0,0,2990);
  check(past.length===1&&!doc.querySelector('sw')&&$('notice').textContent.includes('Verknüpfte ID'),'Kein Typwechsel bei Verweis');
  load(gap,'Ersetzen per Werkzeug');tap(2,1,3000);
  $('pieceList').querySelector('[data-piece="threeway"]').click();
  drag(2,1,3,1);
  check(items.length===2&&past.length===1&&doc.querySelector('sw[type="threeway"][x="3"]'),'Werkzeug ziehen');
  historyStep(past,future);check(xml()===unjoined,'Werkzeug zurück');
  load(fixture,'Schutz');choose('threeway');drag(1,0,0,0);
  check(!past.length&&items.length===1,'Verweis schützt Ziel');
  load(fixture,'Schutz');substitute('T1','sw','left');
  check(stage.bad&&$('propertySave').disabled,'Verweis schützt Elementart');
  $('propertyCancel').click();
  load('<plan><tklist><tk id="A" x="1" y="2"/><tk id="B" x="2" y="2"/><tk id="C" x="1" y="3"/></tklist></plan>','Platz');
  substitute('A','bk','');check(stage.bad&&$('propertySave').disabled,'Block passt nicht');
  $('propertyCancel').click();
  load('<plan><tklist><tk id="A" type="straight" x="1" y="1"/><tk id="B" type="straight" x="6" y="1"/></tklist></plan>','Anschlüsse');
  $('railCheck').click();choose('straight');
  const disconnected=xml();
  check($('railCount').textContent==='4 offen · 0 blockiert','Offene Enden');
  drag(1,1,6,1);
  check(items.length===6&&$('railCount').textContent==='2 offen · 0 blockiert','Beide Enden verbinden');
  historyStep(past,future);check(xml()===disconnected,'Verbindung zurück');
  drag(1,1,1,4);check(xml()===disconnected,'Falsche Seite blockiert');
  drag(1,1,3,4);check(items.length===7&&$('railCount').textContent==='4 offen · 0 blockiert','L verlängern');
  $('railCheck').click();load(fixture,'Testkopie');
  choose('straight');
  drag(1,1,4,4);drag(9,1,6,4);drag(9,9,6,6);drag(1,9,4,6);
  check(items.length===29,'Gleiszahl');
  choose('select');drag(0,1,10,10);
  check(selected.length===28,'Auswahl');
  const before=xml();drag(1,1,0,0);check(xml()===before,'Kollision');
  drag(1,1,2,2);
  const exported=xml();
  check(exported!==before && items[1].getAttribute('x')==='2','Verschieben');
  historyStep(past,future);check(xml()===before,'Undo');
  historyStep(future,past);check(xml()===exported,'Redo');
  load(exported,'Reimport');
  check(doc.isEqualNode(parse(exported)),'Reimport');
  const copy=doc.cloneNode(true);
  copy.querySelectorAll('tklist > tk:not([id="T1"])').forEach(t=>t.remove());
  check(copy.isEqualNode(parse(fixture)),'Fremddaten');
  check(!errors.length,errors.join(' / '));
  return exported;
 }finally{map.setPointerCapture=capture;window.removeEventListener('error',onError)}
})()
