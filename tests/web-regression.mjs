// Node 22.7+ (or Node 20 with --experimental-default-type=module), no packages required.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL(fs.existsSync(new URL('../js/game.js',import.meta.url)) ? '../' : '../dist/',import.meta.url);
const read = file => JSON.parse(fs.readFileSync(new URL('data/'+file+'.json',root),'utf8'));
const load = name => import(new URL('js/'+name+'.js',root));
const {applyLayout}=await load('layout');
const sim=await load('simulation');
const {anchor,pickups,available}=await load('pixel/markers');
const {settle,nearby,pointWalkable,updateNpcMovement,movePlayer,WorldRenderer}=await load('renderer');
const content={...read('world'),...applyLayout(read('maps'),read('geometry'))};
const scenes=content.regions.concat(content.places), portals=scenes.flatMap(s=>s.portals);
const landmarks=scenes.flatMap(s=>s.landmarks.filter(t=>t.interactive));
const sceneFor=id=>scenes.find(s=>s.id===id);
assert.equal(scenes.length,18);
assert.equal(content.npcs.length,7);

// Flood-fill with steps smaller than a foot collider. Confirm all spawns
// belong to one component and that actual E-key targeting works from it.
const reachable=new Map(), initial=sim.createInitialState(content);
function closest(s,p){
  let d=Infinity,nearest;
  for(const a of reachable.get(s.id)){
    const dx=Math.max(0,p.x-a.x,a.x-p.x-(p.w||0));
    const dy=Math.max(0,p.y-a.y,a.y-p.y-(p.h||0));
    const ds=dx*dx+dy*dy;
    if(ds<d){d=ds;nearest=a;}
    if(!d)break;
  }
  return {point:nearest,dist:Math.sqrt(d)};
}
function approach(state,s,target,id=target.id) {
  const {point,dist}=closest(s,target);
  state.player={...point,present:true};
  state.placeId=s.id;
  const found=nearby(state,s,content).find(t=>t.id===id);
  assert.ok(found,s.id+' cannot reach '+id+' at distance '+dist);
  return found;
}
for(const s of scenes){
  const spawns=portals.filter(p=>p.targetPlaceId===s.id).map(p=>({...p.spawn}));
  if(s.id==='player-room')spawns.push({...initial.player});
  assert.ok(spawns.length,s.id);
  for(const p of spawns){settle(p,s);assert.ok(pointWalkable(s,p.x,p.y));}
  const points=[spawns[0]],seen=new Set(),step=4;
  seen.add(spawns[0].y*s.width+spawns[0].x);
  for(let i=0;i<points.length;i++){
    const p=points[i];
    for(const [x,y] of [[p.x+step,p.y],[p.x-step,p.y],[p.x,p.y+step],[p.x,p.y-step]]){
      const k=y*s.width+x;
      if(seen.has(k))continue;
      seen.add(k);
      if(pointWalkable(s,x,y))points.push({x,y});
    }
  }
  reachable.set(s.id,points);
  for(const p of spawns)assert.ok(closest(s,p).dist<step*1.5,'Disconnected spawn in '+s.id);
  const state=sim.createInitialState(content);
  for(const p of s.portals){
    assert.ok(sceneFor(p.targetPlaceId));
    if(p.revealFlag){
      state.player=closest(s,p).point;
      assert.ok(!nearby(state,s,content).some(v=>v.id===p.id));
      state.flags[p.revealFlag]=true;
    }
    approach(state,s,p);
  }
  for(const target of s.landmarks.filter(x=>x.interactive))approach(state,s,target);
}
for(const elapsed of [0,35,960,1020,1050,1080,1140,1220]){
  const state=sim.createInitialState(content);
  sim.advanceWorld(state,content,elapsed/2);
  for(let i=0;i<80;i++)updateNpcMovement(state,content,.2);
  for(const [id,p] of Object.entries(state.npcs)){
    if(id==='ada')continue;
    const s=sceneFor(p.placeId);
    assert.ok(pointWalkable(s,p.x,p.y),id+' in '+s.id);
    approach(state,s,p,id);
  }
}
const moved=sim.createInitialState(content);
movePlayer(moved,sceneFor('player-room'),-900,0);
assert.ok(moved.player.x>120 && pointWalkable(sceneFor('player-room'),moved.player.x,moved.player.y));
console.log('Reachable:',scenes.length,'scenes,',portals.length,'portals,',landmarks.length,'interactions. NPC schedules OK.');

// Small DOM substitute for clicking the game's actual puzzle handlers.
// Timers execute synchronously. No browser or network is needed.
const noop=()=>{}, elements=new Map(), saved=new Map();
function element(dataset={}){
  const hidden=new Set();
  return {dataset,style:{},focus:noop,classList:{contains:c=>hidden.has(c),add:c=>hidden.add(c),remove:c=>hidden.delete(c)},
    addEventListener(name,f){this['on'+name]=f;},
    click(){if(!this.disabled){assert.ok(this.onclick);this.onclick();}}};
}
function select(name){
  if(!elements.has(name))elements.set(name,element());
  return elements.get(name);
}
let group=[],profiles=[];
function all(selector){
  if(selector==='[data-profile]'){
    const cards=select('#people-list').innerHTML.matchAll(/data-profile='([^']+)'/g);
    return profiles=Array.from(cards,c=>element({profile:c[1]}));
  }
  if(selector==='.sequence-grid button'){
    const fields=[...select('#puzzle-board').innerHTML.matchAll(/data-label="([^"]+)"/g)];
    return group=fields.map(f=>element({label:f[1]}));
  }
  if(['.gear-slot','.dial-button'].includes(selector))return group=[0,1,2].map(index=>element({index}));
  return [];
}
globalThis.window={addEventListener:noop};
globalThis.document={createElement:()=>({get innerHTML(){return this.textContent;}}),querySelector:select,querySelectorAll:all,getElementById:id=>select('#'+id),addEventListener:noop,removeEventListener:noop};
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
globalThis.setTimeout=f=>f();
const {Game}=await load('game'), {GameUI}=await load('ui');
const ui=Object.assign(Object.create(GameUI.prototype),{content,modalCloseCallbacks:new Map(),inspect:noop,update:noop,showBanner:noop,showGame:noop,showEnding:noop,fade:noop,playReset:(_,f)=>f()});
const game=Object.assign(Object.create(Game.prototype),{ui,content,keys:new Set(),audio:{play:noop},started:true,state:sim.createInitialState(content),saveKey:'test'});
const click=id=>select('#'+id).click();
function use(id){
  const s=scenes.find(s=>s.landmarks.some(p=>p.id===id));
  const found=approach(game.state,s,s.landmarks.find(t=>t.id===id));
  game.interactLandmark(found.value);
  if(pickups[id]){
    assert.equal(available(found.value,game.state),false);
    assert.ok(!nearby(game.state,s,content).some(o=>o.id===id),id+' still receives input after pickup');
  }
}
function talk(npc,id){
  const s=game.state;
  sim.syncNpcSchedules(s);
  updateNpcMovement(s,content,0);
  const who=s.npcs[npc];
  approach(s,sceneFor(who.placeId),who,npc);
  assert.ok(sim.getNpcActions(npc,s).some(t=>t.id===id),id);
  const answer=sim.applyNpcAction(npc,id,s);
  sim.syncWorldFlags(s);
  if(answer.puzzle)ui.openPuzzle(answer.puzzle,s,()=>assert.ok(sim.completePhotoDevelopment(s)));
}
function travel(id){
  const s=scenes.find(s=>s.portals.some(p=>p.id===id));
  game.travel(approach(game.state,s,s.portals.find(p=>p.id===id)).value);
}
const missingAction=(npc,id)=>assert.ok(!sim.getNpcActions(npc,game.state).some(t=>t.id===id),id);
const state=game.state;
travel('room8_to_hall');travel('hall_to_lobby');assert.equal(state.placeId,'inn-lobby');
const before=state.player.x;
movePlayer(state,game.scene,-120,0);
assert.equal(before-state.player.x,120,'Must be able to leave the stair railing');
use('player_bed');assert.equal(state.loopElapsed,30);
use('repair_orders');use('inn_ledger');use('installation_wrench_pickup');
missingAction('dorothea','exchange_room7_key');
missingAction('arthur','commit_stop_clock');
use('master_console');assert.ok(!state.evidence.master_ar_record);
use('master_clock_mechanism');click('test-master');assert.ok(!state.repairs.master);
click('swap');group[2].click();click('ccw');group[0].click();click('cw');group[1].click();click('cw');click('cw');click('test-master');
assert.ok(state.repairs.master);
use('master_console');use('silver_tuning_fork_pickup');
use('chapel_clock_mechanism');assert.ok(select('#install-pin').disabled);ui.closeModal('puzzle-modal');
use('missing_pin');use('chapel_clock_mechanism');click('install-pin');assert.ok(state.repairs.chapel);
use('chapel_install_log');use('room7_tag_pickup');
assert.ok(!state.flags.basement_open);
use('spare_lens_pickup');use('tide_clock');click('test-tide');assert.ok(!state.repairs.tide);
for(const i of [0,1,2])group[i].click();
click('test-tide');assert.ok(state.repairs.tide && state.flags.basement_open);
travel('cabin_to_basement');assert.equal(state.placeId,'clock-basement');
use('tool_identification_cards');
assert.ok(!state.flags.fork_identified&&!state.flags.wrench_identified&&!state.flags.lens_identified);
use('brake_interface');use('red_erase_lever');use('white_continue_knob');assert.ok(!state.endingId);
for(const id of ['identify_wrench','identify_fork','identify_lens','research_return_exposure','compare_ar_records'])talk('florence',id);
missingAction('florence','cross_reference_ada');
talk('arthur','commit_stop_clock');assert.equal(state.flags.clock_stop_minute,state.minute);
talk('beatrice','commit_seventh_bell');
use('seventh_hammer');use('belfry_calibration_rope');assert.ok(state.flags.seventh_signal_ready);
talk('conrad','route_surface_light');
assert.ok(sim.surfaceProtocolReady(state));
game.save();
const fork=game.loadRaw();
use('red_erase_lever');assert.equal(state.endingId,'surface');
game.continueGame();assert.equal(game.state.endingId,'surface');
saved.set('test',JSON.stringify(fork));game.continueGame();
const route=game.state;
talk('conrad','route_darkroom_light');assert.ok(!route.flags.hidden_darkroom_open);
talk('dorothea','exchange_room7_key');assert.ok(route.flags.hidden_darkroom_open);
assert.ok(!sim.surfaceProtocolReady(route));
sim.advanceWorld(route,content,(1200-route.loopElapsed)/2);
assert.ok(route.flags.low_tide);assert.equal(route.minute,120);
travel('enter_low_tide_cave');assert.equal(route.placeId,'harbor');
talk('conrad','receive_flashlight');travel('enter_low_tide_cave');
assert.equal(route.placeId,'low-tide-cave');sim.advanceWorld(route,content,90);assert.equal(route.minute,120);
use('cave_negative_pickup');travel('cave_to_harbor');
sim.advanceWorld(route,content,30);assert.ok(!route.flags.low_tide);
use('development_bench');
assert.ok(!route.photos.unfinished_portrait && select('#puzzle-modal').classList.contains('hidden'));
talk('elias','develop_cave_negative');group[0].click();assert.ok(!route.photos.unfinished_portrait);
for(const i of [1,2,0])group[i].click();
assert.ok(route.photos.unfinished_portrait);
ui.renderPeople(route);
assert.equal(profiles.length,6);
assert.equal(new Set(profiles.map(p=>p.style.backgroundPosition)).size,6);
assert.ok(profiles.every(p=>!p.style.backgroundPosition.includes('NaN')));
talk('florence','cross_reference_ada');travel('studio_to_darkroom');
assert.equal(route.npcs.ada.placeId,'hidden-darkroom');
ui.renderPeople(route);
assert.equal(profiles.length,7);
assert.equal(new Set(profiles.map(p=>p.style.backgroundPosition)).size,7);
sim.advanceWorld(route,content,180);assert.equal(route.loopElapsed,1260);
use('identity_fixing_table');assert.ok(select('#fix-identity').disabled);ui.closeModal('puzzle-modal');
for(const id of ['name','residence','duty','face'])talk('ada','anchor_ada_'+id);
use('identity_fixing_table');click('fix-identity');assert.ok(route.photos.fixed_portrait);
travel('darkroom_to_studio');use('witness_slot_seven');use('red_erase_lever');assert.ok(!route.endingId);
use('white_continue_knob');assert.equal(route.endingId,'true');
assert.equal(JSON.parse(saved.get('time-echo-endings')).length,2);
console.log('Five puzzles, prerequisites, both endings, time windows and save restoration OK.');

// Cross-loop memory is distinct from physical evidence and NPC conversations.
const previous=game.state=sim.resetLoop(route,content);
previous.npcNotes.arthur=[{loop:2}];
sim.addItem(previous,'installation_wrench');
previous.conversationOpen=true;
sim.advanceWorld(previous,content,4);assert.equal(previous.loopElapsed,2);
previous.conversationOpen=false;
game.handleWorldEvents(sim.advanceWorld(previous,content,(1435-2)/2));
const reset=game.state;
assert.equal(reset.loopCount,2);assert.equal(reset.minute,360);
assert.ok(reset.knowledge.ada_identity && reset.inventory.fixed_portrait);
assert.ok(!reset.flags.basement_open && !reset.inventory.installation_wrench && !reset.evidence.master_ar_record);
assert.deepEqual(reset.npcNotes,{});
console.log('Reset at 05:55, persistent knowledge, portraits, transient tools and NPC memory OK.');

// The same landmark resolves to the same marker at any animation time.
// Hiding hints must also hide the selected cue. In both cases E stays active.
const room=sceneFor('player-room'),order=room.landmarks.find(p=>p.id==='repair_orders');
const {x:ox,y:oy}=anchor(order);
const drawCalls=[],ctx={fillRect(...args){drawCalls.push(args);}};
const indic=(hints,time,x=ox-30)=>WorldRenderer.prototype.indicators.call(
  {targetId:order.id,hints},ctx,{...room,landmarks:[order],portals:[]},reset,[{x,y:oy+40}],time);
indic(true,0);
const mark=drawCalls.splice(0);
assert.ok(mark.length>0);
indic(true,218.5);
assert.deepEqual(drawCalls.splice(0),mark);
indic(false,10);indic(true,12,ox);
assert.equal(drawCalls.length,0);
for(const id of Object.keys(pickups)){
  const obj=landmarks.find(o=>o.id===id);
  assert.ok(available(obj,reset),id+' should return after reset');
}
console.log('Resident portraits, pickup focus, stationary markers and occlusion OK.');

// Use the offline service through the actual dialogue handler, also while
// the seventh resident has no known name. Typed claims must not grant items.
const {AIService}=await load('ai');
game.ai=new AIService({backendEnabled:false});
let reply='';
Object.assign(ui,{appendMessage:(_,s)=>{reply=s;},setConversationPending:noop,setConversationProvider:noop});
async function ask(id,message){
  game.currentConversationNpc=id;
  reply='';
  await game.talkFree(content.npcs.find(n=>n.id===id),message);
  assert.ok(reply && !/玩家|本轮|锚点|白名单|知识锁|。。|刚才那句没听清/.test(reply),reply);
  return reply;
}
assert.match(await ask('dorothea','旅店有一扇没编号的门吗？'),/墙/);
await ask('dorothea','能不能给我无编号钥匙？');
assert.ok(!reset.inventory.unnumbered_key);
assert.doesNotMatch(await ask('ada','你是谁？'),/艾达|罗文|校准员|Ada/i);
await ask('beatrice','你能不能敲第七声？');
assert.ok(!reset.flags.beatrice_rings_seventh);
for(const npc of content.npcs){
  await ask(npc.id,'你好！');
  await ask(npc.id,'你平常做什么？');
  await ask(npc.id,'没听懂');
}
console.log('All seven offline conversations and hidden identity guards OK.');
