import assert from 'node:assert/strict';
import test from 'node:test';
import {parseBox} from '../docs/.vitepress/theme/utils/box.mjs';
import {receiveBox} from '../docs/.vitepress/theme/utils/boxTransfer.mjs';

const read = input => parseBox(JSON.stringify(input));
test('wrapped, packed and plain saves project the same private-data-free Box', () => {
  const raw = { mons: [{uid:'private', id:25, level:50, reg:'johto', shiny:true}],
    dex:{25:{shiny:1}, 26:{caught:1}}, link:{to:'johto'}, candy:{run:{mons:[{src:'private'}]}} };
  const packed = { ...raw, mons:undefined, fmt:2, dex:{25:[1,0,1,1],26:[1,0,1,null,1]},
    mz:{m:[['private',25,50,0,0,1,0,{shiny:true}]],r:['johto'],dx:1} };
  const expected = read(raw);
  assert.deepEqual(expected.shinyDex,[25]);
  assert.equal(expected.mons[0].away,true);
  assert.deepEqual(expected.factoryIndices,[0]);
  for (const save of [raw,packed]) {
    assert.deepEqual(read(save),expected);
    assert.deepEqual(read({pokecatch:1,save}),expected);
  }
  assert.doesNotMatch(JSON.stringify(expected),/private/);
  assert.throws(()=>read({...packed,fmt:3}));
  assert.throws(()=>read({...packed,mz:{}}));
  assert.throws(()=>read({...packed,mons:[]}));
});

test('transfer only previews a matching reply from the opener once', () => {
  const origin='https://pokecatch-online.app', id='00000000-0000-4000-8000-000000000000';
  // Helper 1.0.17 predates ownedOnly, dexDisplay and eliteProgress.
  const member={level:76,rank:0,shiny:false,source:'box',away:false,up:{},h:'',ban:[]};
  const box={format:'pc-box-1',autoSwitch:true,shinyDex:[],linkTo:null,
    mons:[25,90125,172].map(id=>({...member,id})),factoryIndices:[2]};
  const events=new EventTarget(), messages=[], previews=[];
  const opener={postMessage(...args){messages.push(args);}};
  const win=Object.assign(events,{opener,location:{hash:'#transfer='+id+'&game='+origin},
    history:{replaceState(){}},setTimeout,clearTimeout});
  const stop=receiveBox(win,text=>previews.push(parseBox(text)),()=>assert.fail());
  const send=(source=opener,from=origin,key=id)=>events.dispatchEvent(Object.assign(new Event('message'),
    {source,origin:from,data:{type:'pc-box-preview',box,id:key}}));
  assert.deepEqual(messages,[[{type:'pc-box-ready',id},origin]]);
  send({});send(opener,'https://example.org');send(opener,origin,'wrong');
  assert.equal(previews.length,0);
  send();send();stop();
  assert.deepEqual(previews,[box]);
  win.location.hash='#transfer='+id+'&game=https://example.org';
  assert.equal(receiveBox(win,()=>assert.fail(),()=>assert.fail()), undefined);
  assert.equal(messages.length,1);
});
