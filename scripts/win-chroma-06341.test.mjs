import assert from 'node:assert/strict';
import test from 'node:test';
import targets from '../docs/.vitepress/data/win-targets.json' with {type:'json'};
import {prepare} from '../docs/.vitepress/theme/utils/winRate.mjs';
import mega from '../docs/.vitepress/data/mega-guide.json' with {type:'json'};
import full from '../docs/.vitepress/data/elite-full.json' with {type:'json'};
import {auditedBuild,captureMetrics} from '../docs/.vitepress/theme/utils/captureClock.mjs';
import {battlePlan,challengeStage,defaultMember,sameBuild} from '../docs/.vitepress/theme/utils/winModes.mjs';
import {boxKey,pickBox} from '../docs/.vitepress/theme/utils/box.mjs';
import {guideTarget} from '../docs/.vitepress/theme/utils/eliteBoxView.mjs';
import {eliteScope,raidBase} from '../docs/.vitepress/theme/utils/eliteBoxGate.mjs';
import {boxSimulation} from '../docs/.vitepress/theme/utils/boxTeam/simulationLink.mjs';
import {teamSimulation} from '../docs/.vitepress/theme/utils/teamSimulation.mjs';
import {captures,stageRequest} from '../docs/.vitepress/theme/utils/eliteEarnings.mjs';
import {createEarningsRun} from '../docs/.vitepress/theme/utils/eliteEarningsRun.mjs';
import {version,reportAlgorithm} from '../docs/.vitepress/theme/utils/boxTeam/request.mjs';
import {storedReport,storageWarning} from '../docs/.vitepress/theme/utils/boxTeam/session.js';

// Native battleStart results, 0.6.354. Check the whole raid roster independently of extraction.
const observed={
  71501:[20088,.75504],71502:[24105,.723008],73801:[21902,.723194],73811:[23587,.7055],
  73821:[25166,.52374],73831:[23230,.446048],73841:[23976,.496584],77191:[19642,1.005158]
};
const revision=21;
const box=pickBox({mons:[625,...new Set(raidBase.values())].map(id=>({id,level:100})),
  adv:{badges:['Forêt','Maître Kalos']},dex:{},seen:{}});
const input={box,revision,linkTo:null,forme:38602,night:false};
test('Shiny raid nerfs reach the stage picker, My Box, and earnings, keeping the normal and Elite ladders',()=>{
  assert.ok(sameBuild);
  assert.deepEqual(targets.challengeSource,{version:full.version,build:full.build,sha256:full.app});
  assert.deepEqual(mega.legendHpSource,targets.challengeSource);
  assert.ok(auditedBuild(targets,targets));
  assert.equal(auditedBuild(targets,{...targets,sha256:'mixed'}),false);
  const raids=targets.extraZones.filter(z=>z.mega);
  assert.deepEqual(raids.map(r=>r.id).sort(),Object.keys(observed).map(Number).sort());
  assert.equal(captures.length,75);
  for(const z of raids){
    const {id}=z,[hp,power]=observed[id];
    assert.ok(Math.abs(z.chroma.power-power)<1e-12);
    const boss=mega.legendRaids.find(row=>row.foeId===id);
    assert.equal(boss.hps.chroma,hp);
    const q={target:id,night:false,team:[defaultMember(625)]};
    const plan=battlePlan({...q,...challengeStage(z,6)});
    assert.equal(plan.groups[0].power,z.chroma.power);
    assert.equal(plan.groups[0].team[0].hpPower,z.chroma.hp);
    assert.equal(plan.catchRate,.01);
    assert.equal(prepare(plan.condition).foes[0].max,hp);
    assert.equal(plan.groups[0].team[0].shinyBonus,15);
    assert.equal(plan.weather,boss.weather);
    assert.deepEqual(plan.weatherDamage,boss.weatherDamage);
    if(id===71502){
      assert.equal(plan.weather,'psyche');
      assert.deepEqual(plan.weatherDamage,{psychic:1.1,bug:.75,ghost:.75});
      assert.equal(z.chroma.hp,2.88);
    }
    for(let stage=0;stage<=5;stage++){
      const normal=battlePlan({...q,...challengeStage(z,stage)}),row=z.tiers[Math.max(0,stage-1)];
      assert.equal(normal.groups[0].power,row.power);
      assert.equal(normal.groups[0].team[0].hpPower,row.hp);
      assert.equal(normal.groups[0].team[0].shiny,false);
    }
    const request=stageRequest(input,id,0);
    const target=guideTarget('mega-raid',{foeId:id},'chroma');
    assert.deepEqual(request.target,target);
    const guide={...input,mode:'elite',target,context:{simulation:true,linkTo:null}};
    const locked={...guide,target:{id,tier:5},context:{windowOpen:true,capDone:false,linkTo:null,eliteBest:4,unlocked:true}};
    assert.equal(eliteScope(locked).reason,'RAID_CAPTURE_REQUIRED');
    for(const r of [guide,request]){
      assert.equal(eliteScope(r).status,'ready');
      const link=boxSimulation(r,{order:['21:0'],changes:[],bans:[[]],selected:{first:23001,n:1000}});
      const x=teamSimulation({version:1,request:{...link,wins:999}});
      assert.equal(x.screen,'mega');assert.equal(x.plan.catchRate,.01);
      const metrics=captureMetrics(x.request,{n:100,rate:.5,avgSteps:60,catchRate:.01,directDefeats:0},{misses:400});
      assert.deepEqual([metrics.baseRate,metrics.attempts,metrics.scope],[.01,200,'continuous']);
      assert.ok(Math.abs(metrics.battleSeconds-67.2)<1e-10);
      assert.deepEqual(x.plan.groups,plan.groups);assert.equal('wins' in x.request,false);
    }
  }
});

test('The old bundle cannot restore a raid report or any of the three earnings qualities',async t=>{
  const archives=[
    'box-team-7-open/c66a5bfb2905558a9461b7262ca97c0689b6693031aa5c8d346c11de140b5734/0.6.332/e2057e16bb',
    'box-team-7-open/69ed3ef6022f3442df2b899b8e1384fe3d2a2f35f79162f29a229f4ecad91bb2/0.6.341/2211e63b0a'
  ];
  assert.ok(!archives.includes(version));
  assert.ok(version.includes('/'+targets.sha256+'/'));
  const saved=JSON.stringify({...box,importId:revision});
  const report={revision,status:'complete',results:{old:true}};
  const rows=new Map();
  const prior=globalThis.window;
  t.after(()=>{if(prior===undefined)delete globalThis.window;else globalThis.window=prior});
  globalThis.window=Object.assign(new EventTarget(),{
    localStorage:{getItem:key=>key===boxKey?saved:null},
    indexedDB:{open(){
      const request={result:{transaction(){
        const get={},tx={objectStore:()=>({get:mode=>Object.assign(get,{result:rows.get(mode)})})};
        queueMicrotask(()=>{get.onsuccess();tx.oncomplete()});
        return tx;
      }}};
      queueMicrotask(()=>request.onsuccess());return request;
    }}
  });
  const restored=[];
  async function read(mode,key){
    const scope=v=>JSON.stringify(['plans-1',v,revision,reportAlgorithm(mode)]);
    const row={entries:[{key,report}]};
    rows.set(mode,row);
    for(const old of archives){
      row.scope=scope(old);
      assert.equal(await storedReport(mode,key),undefined);
    }
    row.scope=JSON.stringify(['plans-1',version,revision,'elite-win-turns-1']);
    assert.equal(await storedReport(mode,key),undefined);
    row.scope=scope(version);
    assert.deepEqual(await storedReport(mode,key),report);
    restored.push(mode);
  }
  await read('elite','raid');
  const scan=createEarningsRun({read});
  await scan.restore(input);
  assert.deepEqual(restored,['elite','elite-earnings','elite-earnings-standard','elite-earnings-deep']);
  assert.deepEqual(scan.results.value,{});assert.equal(storageWarning().value,false);
});
