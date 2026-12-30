import assert from 'node:assert/strict';
import test from 'node:test';
import guide from '../docs/.vitepress/data/mega-guide.json' with {type:'json'};
import {parseBox,pickBox} from '../docs/.vitepress/theme/utils/box.mjs';
import {stoneAnalysis} from '../docs/.vitepress/theme/utils/megaStones.mjs';

const parse = value => parseBox(JSON.stringify(value));
const save = (mega={},extra={}) => ({mons:[{id:1,level:1}],adv:{unlocked:101},mega:{g:{},s:{},...mega},...extra});
const analyze = raw => stoneAnalysis(guide,parse(raw));
const get = (rows,key,shiny=false) => rows.find(r=>r.stone.key===key && r.shiny===shiny);

test('legacy Box is unknown, all 84 regular stone slots survive portable export and packed imports',()=>{
  assert.equal(analyze({mons:[{id:1,level:1}]}),null);
  const g=Object.fromEntries(guide.stones.map(s=>[s.key,[0,1]]));
  const raw=save({g,s:{...g,secret:[1,0]},seen:['private'],qb:{private:3}});
  const portable=pickBox(raw);
  assert.doesNotMatch(JSON.stringify(portable),/secret|private/);
  assert.equal(parse(portable).boxSource,undefined);
  assert.deepEqual({...parse(portable),boxSource:'save'},parse(raw));
  const {mons,...rest}=raw;
  const packed={...rest,fmt:2,mz:{m:[[1,1,1,0,0,0,0,{}]]}};
  const rows=analyze({pokecatch:1,save:packed});
  assert.equal(rows.length,84);
  assert.ok(rows.every(r=>r.status==='used'));
  assert.throws(()=>parse(save({g:{venusaurite:[0,-1]}})));
  assert.throws(()=>parse(save({nd:{venusaurite:'2'}})));
});

// Reference outcomes replayed with the v0.6.292 game using a synthetic trainer.
const trainer={id:'sample',since:1012345678901};
test('wild sequences use total attempts and dry counters separately and share Charizard X/Y',()=>{
  const raw=save({nd:{charizardite:99,beedrillite:0},n:{beedrillite:108,blazikenite:180}},{trainer});
  const before=structuredClone(raw);
  const {exact}=parse(raw).mega;
  assert.deepEqual(exact['charizardite-y'],[3,224]);
  assert.deepEqual(exact['charizardite-x'],[116,347]);
  assert.deepEqual(exact.beedrillite,[99,215]);
  assert.deepEqual(exact.blazikenite,[2,9]);
  const rows=analyze(raw);
  assert.equal(get(rows,'blazikenite',true).attempts,9);
  assert.ok(rows.every(r=>!('attempts' in r)||r.attempts>0));
  assert.equal(rows.filter(r=>'attempts' in r).length,68);
  assert.deepEqual(raw,before);
});

test('raids count total boss wins including the other color and respect migrated streaks',()=>{
  const rows=analyze(save({dry:{glalitite:{n:44,s:8}},r:{pidgeotite:26}},{trainer}));
  assert.equal(get(rows,'glalitite').attempts,20);
  assert.equal(get(rows,'glalitite',true).attempts,21);
  assert.equal(get(rows,'pidgeotite').attempts,23);
  assert.equal(get(rows,'pidgeotite',true).attempts,10);
  assert.equal(get(rows,'lucarionite',true).fixed,1);
  const used=get(analyze(save({g:{pidgeotite:[0,1]}},{trainer})),'pidgeotite');
  assert.equal(used.raid.chapter,1);
  assert.equal(used.attempts,undefined);
});

test('all geodes use the same opening index, preserving candidate order across awards',()=>{
  const {exact}=parse(save({},{trainer,under:{stoneDry:12,opened:[0,0,0,0,17]}})).mega;
  assert.deepEqual(exact.aerodactylite,[6,28]);
  assert.deepEqual(exact.steelixite,[29,42]);
  assert.deepEqual(exact.sablenite,[49,54]);
});

test('pending normal pickup is ready now and the other color starts after collection',()=>{
  const rows=analyze(save({wait:{gengarite:0},qb:{gengarite:90},qd:{gengarite:0}},{trainer,stats:{battles:100}}));
  assert.equal(get(rows,'gengarite').fixed,0);
  const shiny=get(rows,'gengarite',true);
  assert.equal(shiny.cooldown,5);
  assert.equal(shiny.attempts,56);
});

test('portable Box contains counts only, packed import agrees, old Box never invents a sequence',()=>{
  const portable=pickBox(save({},{trainer}));
  assert.doesNotMatch(JSON.stringify(portable),/sample|1012345678901|trainer|since/);
  const packed={fmt:2,mz:{m:[[1,1,1,0,0,0,0,{}]]},trainer,mega:{g:{},s:{}}};
  assert.deepEqual(parse({pokecatch:1,save:packed}).mega.exact,portable.mega.exact);
  assert.deepEqual(parse(portable).mega.exact,portable.mega.exact);
  assert.equal(get(analyze(save()),'blazikenite').attempts,null);
  delete portable.mega.exact;
  assert.equal(get(analyze(portable),'scizorite',true).attempts,null);
  portable.mega.exact={scizorite:[null,-1]};
  assert.throws(()=>parse(portable));
});

test('matching ranks, floor record, eggs, eligible coin progress and starter selection',()=>{
  const rows=analyze(save({au:[15,6]},{mons:[{id:282,level:30,shiny:true,rank:2}],
    casino:{push:{mc:1180}},tower:{top:150,best:{floor:170}},adv:{unlocked:87,gifts:{'starter-kanto-kalos':4}}}));
  assert.equal(get(rows,'gardevoirite',true).left,3);
  assert.equal(get(rows,'gardevoirite').rank,-1);
  assert.equal(get(rows,'metagrossite',true).left,30);
  assert.equal(get(rows,'audinite',true).left,19);
  assert.equal(get(rows,'alakazite').coins,2120);
  assert.equal(get(rows,'charizardite-x').source.channel,'story');
  assert.equal(get(rows,'venusaurite').source.channel,'wild');
});
