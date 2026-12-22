// All writes go to a mock file handle.
import { editorContext, source } from './harness.mjs'
import { runInNewContext } from 'node:vm'
import assert from 'node:assert/strict'
await runInNewContext(
  source +
    `
(async()=>{
 let text='',writes=0,broken=false;
 const handle={
  getFile:async()=>({text:async()=>text,size:text.length,name:'example.xml'}),
  createWritable:async()=>({
   async write(s){writes++;text=broken?'wrong':s},async close(){},async abort(){}
  })
 };
 await writeVerified(handle,'one');
 assert.equal(text,'one');
 await assert.rejects(writeVerified(handle,'two'),/neue Ausgabedatei/);
 await writeVerified(handle,'two','one');
 assert.equal(snapshots()[0].data,'one');
 text='external';
 await assert.rejects(writeVerified(handle,'three','two'),/extern/);
 assert.equal(text,'external');assert.equal(writes,2);
 broken=true;
 await assert.rejects(writeVerified(handle,'three','external'),/weicht/);
 for(let i=0;i<8;i++)archivePlan('data'+i,'name','test');
 assert.equal(snapshots().length,5);
 assert.equal(snapshots()[0].data,'data7');
 localStorage.setItem=()=>{throw Error('quota')};
 await assert.rejects(writeVerified(handle,'four','wrong'),/Sicherung/);
 assert.equal(writes,3);
})()`,
  editorContext(),
)
console.log('OK: verified writes, existing files, backups, external changes, corrupt writes, quota')
for (const direct of [true, false]) {
  const result = await runInNewContext(
    source +
      `
 (async()=>{
  title='My Plan.xml';original='';
  // The fake DOM serializes JSON. Exercise distinct disk and editor representations.
  formatPlanXML = raw => 'formatted:' + raw;
  let data=xml(),disk='',requested=[],downloads=[],prevented=0;

  downloadXML=(content,name)=>downloads.push([content,name]);
  const key=shiftKey=>window.onkeydown({key:'s',metaKey:true,shiftKey,preventDefault(){prevented++}});
  if(pickerAvailable){
   window.showSaveFilePicker=async options=>{
    requested.push(options.suggestedName);
    return {name:'output.xml',getFile:async()=>({text:async()=>disk,size:disk.length,name:'output.xml'}),
     createWritable:async()=>({write:async s=>{disk=s},close:async()=>{}})};
   };
   await key(false);assert.equal(disk,'formatted:'+data);assert.equal(original,data);
   doc.documentElement.setAttribute('title','2');data=xml();await key(false);assert.equal(disk,'formatted:'+data);assert.equal(requested.length,1);
   await key(true);assert.equal(requested.length,2);
   assert.equal(prevented,3);
  }else{
   await key(false);await key(true);
   assert.equal(downloads[0][1],'My Plan.xml');assert.equal(downloads[1][1],'Variant.xml');
   assert.equal(prevented,2);assert.equal(original,'');
   stage={};await key(false);assert.equal(downloads.length,2);
  }
  return true;
 })()`,
    { ...editorContext(), prompt: () => 'Variant', window: direct ? { showSaveFilePicker() {} } : {} },
  )
  assert.ok(result)
}
console.log('OK: Cmd-S, Save As, session reuse, download filenames and unconfirmed edits')
