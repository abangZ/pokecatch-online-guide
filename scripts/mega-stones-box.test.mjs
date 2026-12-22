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
  assert.deepEqual(parse(portable),parse(raw));
  const {mons,...rest}=raw;
  const packed={...rest,fmt:2,mz:{m:[[1,1,1,0,0,0,0,{}]]}};
  const rows=analyze({pokecatch:1,save:packed});
  assert.equal(rows.length,84);
  assert.ok(rows.every(r=>r.status==='used'));
  assert.throws(()=>parse(save({g:{venusaurite:[0,-1]}})));
  assert.throws(()=>parse(save({nd:{venusaurite:'2'}})));
});

test('wild misses include legacy counters, Charizard shares a pool, explicit zero overrides old progress',()=>{
  const rows=analyze(save({nd:{charizardite:99,beedrillite:0},n:{beedrillite:108,blazikenite:180}}));
  const x=get(rows,'charizardite-x'),y=get(rows,'charizardite-y',true);
  assert.equal(x.next.guarantee,198);
  assert.equal(x.cost.guarantee,198+3*297);
  assert.ok(Math.abs(x.cost.rate-.015*.5*.9)<1e-8);
  assert.ok(Math.abs(y.cost.rate-.015*.5*.1)<1e-8);
  assert.equal(get(rows,'beedrillite').failures,0);
  assert.equal(get(rows,'blazikenite').failures,180);
  const last=analyze(save({n:{charizardite:100},g:{'charizardite-x':[1,0],'charizardite-y':[0,1]},s:{'charizardite-y':[0,1]}}));
  assert.equal(get(last,'charizardite-x',true).cost.guarantee,297);
});

test('raid counters use matching wins, fixed Lucario reward and migrated counters',()=>{
  const rows=analyze(save({dry:{glalitite:{n:44,s:8}},r:{pidgeotite:26}}));
  assert.equal(get(rows,'glalitite').cost.guarantee,179);
  assert.equal(get(rows,'glalitite',true).cost.guarantee,98);
  assert.equal(get(rows,'pidgeotite',true).failures,2);
  assert.equal(get(rows,'lucarionite',true).fixed,1);
  const used=get(analyze(save({g:{pidgeotite:[0,1]}})),'pidgeotite');
  assert.equal(used.raid.chapter,1);
  assert.equal(used.cost,undefined);
});

test('Supreme Geodes exclude complete candidates and carry misses from before the next open',()=>{
  const raw=save({g:{aerodactylite:[0,1]},s:{aerodactylite:[1,0]}},{under:{stoneDry:12,opened:[0,0,0,0,17]}});
  const row=get(analyze(raw),'steelixite');
  assert.equal(row.failures,12);
  assert.equal(row.next.guarantee,33);
  assert.equal(row.cost.guarantee,33+3*45);
  delete raw.under.stoneDry;
  assert.equal(get(analyze(raw),'steelixite').failures,0);
  raw.mega={g:{},s:{}};
  assert.equal(get(analyze(raw),'steelixite').failures,17);
});

test('pending normal pickup is not lost to falsy checks, and next color starts after collection',()=>{
  const rows=analyze(save({wait:{gengarite:0},qb:{gengarite:90},qd:{gengarite:0}},{stats:{battles:100}}));
  assert.equal(get(rows,'gengarite').fixed,0);
  const shiny=get(rows,'gengarite',true);
  assert.equal(shiny.cooldown,5);
  assert.equal(shiny.cost.guarantee,232);
  assert.equal(shiny.cost.rate,.01);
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
