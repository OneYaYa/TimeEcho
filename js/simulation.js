import { deepClone, formatTime } from "./utils.js";

export const LOOP_START_MINUTE = 6 * 60;
export const LOOP_GAME_MINUTES = 24 * 60;
export const LOOP_REAL_SECONDS = 12 * 60;
export const GAME_MINUTES_PER_REAL_SECOND = LOOP_GAME_MINUTES / LOOP_REAL_SECONDS;
// 循环第 1435 分钟触发逆向白线 = 起点 06:00 + 23h55m → HUD 时钟显示 05:55（次日）
export const RESET_WARNING_AT = LOOP_GAME_MINUTES - 5;

const REPAIR_IDS = ["master", "chapel", "tide"];
const PHOTO_ITEMS = new Set(["unfinished_portrait", "fixed_portrait"]);

function initialNpcState(npc) {
  return {
    regionId: npc.regionId || "town",
    placeId: npc.placeId || npc.regionId || "town",
    x: Number(npc.x || 384),
    y: Number(npc.y || 280),
    targetX: Number(npc.x || 384),
    targetY: Number(npc.y || 280),
    facing: "down",
    relationshipLevel: "stranger",
    evidenceLevel: "none",
    memoryPressure: "stable",
    actionState: "unavailable",
    memories: [],
  };
}

export function createInitialState(content, persistent = null) {
  const meta = persistent || {};
  const state = {
    version: 1,
    seed: Number(meta.seed || Math.floor(Math.random() * 0x7fffffff)),
    rngState: Number(meta.rngState || 73129),
    mode: "player",
    regionId: "town",
    placeId: "player-room",
    player: { x: 384, y: 370, facing: "down", present: true },
    loopCount: Number(meta.loopCount || 0),
    loopElapsed: 0,
    minute: LOOP_START_MINUTE,
    dayLabel: "SATURDAY",
    speed: 1,
    weather: "晴",
    flags: { repair_orders_read: false },
    repairs: { master: false, chapel: false, tide: false },
    inventory: {},
    evidence: {},
    knowledge: deepClone(meta.knowledge || {}),
    photos: deepClone(meta.photos || {}),
    journal: deepClone(meta.journal || []),
    npcNotes: deepClone(meta.npcNotes || {}),
    npcs: Object.fromEntries((content.npcs || []).map((npc) => [npc.id, initialNpcState(npc)])),
    conversationOpen: false,
    cinematic: null,
    endingId: null,
    lastLocation: null,
  };
  if (state.photos.unfinished_portrait) state.inventory.unfinished_portrait = 1;
  if (state.photos.fixed_portrait) state.inventory.fixed_portrait = 1;
  // Ada is never rendered merely because the player remembers her.
  if (state.npcs.ada) state.npcs.ada.placeId = "erased-space";
  addJournal(state, "loop", state.loopCount ? `第 ${state.loopCount + 1} 次醒来。床边的钟仍是星期六 06:00。` : "星期六 06:00，在湖畔旅店八号房醒来。", true);
  syncWorldFlags(state);
  syncNpcSchedules(state, content);
  return state;
}

export function normalizeLoadedState(raw, content) {
  if (!raw || typeof raw !== "object") return createInitialState(content);
  const state = createInitialState(content, raw);
  const fresh=state.npcs;
  Object.assign(state, raw);
  state.conversationOpen=false;
  state.cinematic=null;
  state.npcNotes=Object.fromEntries(Object.entries(raw.npcNotes||{}).map(([id,notes])=>[id,notes.filter(n=>n.loop===state.loopCount+1)]));
  state.player = { x: 384, y: 370, facing: "down", present: true, ...(raw.player || {}) };
  state.flags = { ...(raw.flags || {}) };
  state.repairs = { master: false, chapel: false, tide: false, ...(raw.repairs || {}) };
  state.inventory = { ...(raw.inventory || {}) };
  state.evidence = { ...(raw.evidence || {}) };
  state.knowledge = { ...(raw.knowledge || {}) };
  state.photos = { ...(raw.photos || {}) };
  state.npcs = { ...fresh, ...(raw.npcs || {}) };
  syncClock(state);
  syncWorldFlags(state);
  syncNpcSchedules(state, content);
  return state;
}

export function addJournal(state, type, text, persistent = true) {
  if (!text) return;
  const entry = {
    id: `${state.loopCount}:${Math.floor(state.loopElapsed)}:${state.journal.length}`,
    loop: state.loopCount + 1,
    stamp: `${state.dayLabel} ${formatTime(state.minute)}`,
    type,
    text,
    persistent,
  };
  const duplicate = state.journal.slice(-4).some((item) => item.text === text);
  if (!duplicate) state.journal.push(entry);
  if (state.journal.length > 180) state.journal.splice(0, state.journal.length - 180);
}

export function addItem(state, itemId, amount = 1) {
  state.inventory[itemId] = Math.max(0, Number(state.inventory[itemId] || 0) + amount);
  return state.inventory[itemId];
}

export function hasItem(state, itemId) {
  return Number(state.inventory[itemId] || 0) > 0;
}

export function addEvidence(state, evidenceId, note = "") {
  if (!state.evidence[evidenceId]) {
    state.evidence[evidenceId] = true;
    state.knowledge[evidenceId] = true;
    if (note) addJournal(state, "evidence", note);
  }
}

export function learn(state, knowledgeId, note = "") {
  if (!state.knowledge[knowledgeId]) {
    state.knowledge[knowledgeId] = true;
    if (note) addJournal(state, "knowledge", note);
  }
}

export function repairCount(state) {
  return REPAIR_IDS.filter((id) => state.repairs[id]).length;
}

export function syncClock(state) {
  const elapsed = Math.max(0, Math.min(LOOP_GAME_MINUTES, Number(state.loopElapsed || 0)));
  state.minute = (LOOP_START_MINUTE + elapsed) % LOOP_GAME_MINUTES;
  state.dayLabel = elapsed < 18 * 60 ? "SATURDAY" : "SUNDAY";
}

export function syncWorldFlags(state) {
  const elapsed = Number(state.loopElapsed || 0);
  state.flags.low_tide = elapsed >= 20 * 60 && elapsed < 21 * 60;
  state.flags.basement_open = repairCount(state) === REPAIR_IDS.length;
  state.flags.hidden_darkroom_open = Boolean(
    state.flags.counterweight_raised
    && state.flags.light_route_inn_studio
    && hasItem(state, "unnumbered_key"),
  );
  state.flags.slot_seven_filled = Boolean(state.flags.slot_seven_filled || state.photos.fixed_portrait_installed);
}

export function scenePausesTime(state) {
  return ["hidden-darkroom", "low-tide-cave"].includes(state.placeId);
}

export function advanceWorld(state, content, deltaRealSeconds) {
  const events = [];
  if (state.endingId || state.cinematic || state.speed <= 0) return events;
  const previous = Number(state.loopElapsed || 0);
  const modalScale = state.conversationOpen ? 0.25 : 1;
  const sceneScale = scenePausesTime(state) ? 0 : 1;
  state.loopElapsed = Math.min(
    LOOP_GAME_MINUTES,
    previous + Math.max(0, Number(deltaRealSeconds || 0)) * GAME_MINUTES_PER_REAL_SECOND * state.speed * modalScale * sceneScale,
  );
  syncClock(state);
  syncWorldFlags(state);
  syncNpcSchedules(state, content);
  if (previous < RESET_WARNING_AT && state.loopElapsed >= RESET_WARNING_AT) events.push({ type: "reset-warning" });
  if (previous < LOOP_GAME_MINUTES && state.loopElapsed >= LOOP_GAME_MINUTES) events.push({ type: "loop-reset" });
  return events;
}

export function advanceTravel(state, content, realSeconds) {
  if (scenePausesTime(state)) return [];
  const previousConversation = state.conversationOpen;
  state.conversationOpen = false;
  const events = advanceWorld(state, content, Number(realSeconds || 0));
  state.conversationOpen = previousConversation;
  return events;
}

export function resetLoop(state, content) {
  const persistent = {
    seed: state.seed,
    rngState: state.rngState,
    loopCount: state.loopCount + 1,
    knowledge: state.knowledge,
    photos: state.photos,
    journal: state.journal.filter((entry) => entry.persistent !== false),
    npcNotes: {},
  };
  return createInitialState(content, persistent);
}

function moveNpc(state, npcId, placeId, x, y, facing = "down") {
  const npc = state.npcs[npcId];
  if (!npc) return;
  const changedPlace = npc.placeId !== placeId;
  npc.regionId = "town";
  npc.placeId = placeId;
  if (changedPlace || !Number.isFinite(npc.x) || !Number.isFinite(npc.y)) {
    npc.x = x;
    npc.y = y;
  }
  npc.targetX = x;
  npc.targetY = y;
  npc.facing = facing;
}

export function syncNpcSchedules(state) {
  const t = Number(state.loopElapsed || 0);
  const wander = Math.floor(t / 35) % 2 ? 22 : -18;
  // Everyone has a credible workplace and a small late-night routine. They never wait in a generic outdoor pen.
  moveNpc(state, "dorothea", t < 16 * 60 ? "inn-lobby" : "inn-upstairs", t < 16 * 60 ? 430 + wander : 470, t < 16 * 60 ? 275 : 335);
  if(state.flags.arthur_stops_clock)moveNpc(state,"arthur","clock-basement",310,326);
  else moveNpc(state, "arthur", t < 17 * 60 ? "clock-cabin" : "inn-upstairs", t < 17 * 60 ? 385 + wander : 130, t < 17 * 60 ? 300 : 335);
  if(state.flags.beatrice_rings_seventh)moveNpc(state,"beatrice","chapel-belfry",548,368);
  else moveNpc(state, "beatrice", t < 17 * 60 + 30 ? "chapel-interior" : "inn-upstairs", t < 17 * 60 + 30 ? 545 : 240, t < 17 * 60 + 30 ? 320 + wander * .5 : 335);
  moveNpc(state, "conrad", t < 19 * 60 ? "harbor" : "harbor-control", t < 19 * 60 ? 770 + wander * 2 : 560, t < 19 * 60 ? 465 : 315);
  moveNpc(state, "elias", t < 18 * 60 ? "photo-studio" : "inn-upstairs", t < 18 * 60 ? 430 + wander : 590, t < 18 * 60 ? 315 : 335);
  moveNpc(state, "florence", t < 18 * 60 ? "archive-room" : "inn-upstairs", t < 18 * 60 ? 430 + wander : 700, t < 18 * 60 ? 270 : 335);
  if ((state.flags.hidden_darkroom_open || state.flags.slot_seven_filled) && state.placeId === "hidden-darkroom") moveNpc(state, "ada", "hidden-darkroom", 560, 280);
  else if (state.npcs.ada) state.npcs.ada.placeId = "erased-space";
}

function ruleMet(rule, state) {
  if (!rule) return true;
  const value = rule.value ?? true;
  if (rule.type === "flag") return Boolean(state.flags?.[rule.id]) === Boolean(value);
  if (rule.type === "repair") return Boolean(state.repairs?.[rule.id]) === Boolean(value);
  if (rule.type === "item") return hasItem(state, rule.id) === Boolean(value);
  if (rule.type === "evidence") return Boolean(state.evidence?.[rule.id]) === Boolean(value);
  if (rule.type === "knowledge") return Boolean(state.knowledge?.[rule.id]) === Boolean(value);
  if (rule.type === "photo") return Boolean(state.photos?.[rule.id]) === Boolean(value);
  if (rule.type === "repairCount") return repairCount(state) >= Number(rule.value || 0);
  if (rule.type === "timeBetween") return state.loopElapsed >= rule.start && state.loopElapsed < rule.end;
  return true;
}

export function requirementsMet(subject, state) {
  const rules = subject?.requirements || [];
  const missing = rules.filter((rule) => !ruleMet(rule, state));
  return { ok: missing.length === 0, missing };
}

export function getStoryLandmarks(state, _content, scene) {
  if (!scene) return [];
  const landmarks = [];
  if (scene.id === "town" && state.repairs.master) {
    landmarks.push({ id: "master_clock_repaired_glow", type: "clock", label: "重新运转的主钟", description: "秒针已经恢复，却每隔七拍迟疑一次。", interactive: true, x: 537, y: 118, w: 78, h: 76, layer: "foreground" });
  }
  if (scene.id === "harbor" && state.flags.low_tide) {
    landmarks.push({ id: "low_tide_foam", type: "water", x: 1085, y: 454, w: 125, h: 52, layer: "ground", collision: false });
  }
  if (scene.id === "photo-studio" && state.flags.counterweight_raised) {
    landmarks.push({ id: "raised_counterweight_chain", type: "tool", label: "升起的主钟配重", description: "西墙露出了原先被压住的银盐门框。", interactive: true, x: 38, y: 118, w: 48, h: 76, layer: "wall" });
  }
  if (scene.id === "clock-basement" && state.flags.slot_seven_filled) {
    landmarks.push({ id: "ada_fixed_portrait_display", type: "portrait", label: "艾达·罗文的见证肖像", description: "七枚信号灯第一次同时保持稳定。", interactive: true, x: 635, y: 122, w: 48, h: 64, layer: "foreground", color: "#d7b568" });
  }
  return landmarks;
}

export function markRepair(state, repairId) {
  if (!REPAIR_IDS.includes(repairId) || state.repairs[repairId]) return false;
  state.repairs[repairId] = true;
  state.flags[`${repairId}_repaired`] = true;
  const names = { master: "广场主钟", chapel: "礼拜堂六声钟", tide: "港口潮汐钟" };
  const notes={master:"滚筒转起来了，去抄一份记录。",chapel:"第四声接上了。楼上还有一枚单挂的锤。",tide:"去找康拉德问问退潮的时间。"};
  addJournal(state, "repair", `${names[repairId]}修好了。${notes[repairId]}`);
  syncWorldFlags(state);
  return true;
}

export function identifyPossessedTools(state) {
  const identified = [];
  const mapping = {
    installation_wrench: ["wrench_identified", "看柄上的三角口。主钟的紧急制动扳手，能把擒纵器脱开。"],
    silver_tuning_fork: ["fork_identified", "这里刻着 VII。校准礼拜堂第七锤，得用这支音叉。"],
    spare_lens: ["lens_identified", "灯塔的双路镜。主光照航道，副光留给维修用。"],
    flashlight: ["flashlight_identified", "港务处的防水手电。清单上写着，进洞用。"],
  };
  Object.entries(mapping).forEach(([itemId, [flag, text]]) => {
    if (hasItem(state, itemId) && !state.flags[flag]) {
      state.flags[flag] = true;
      learn(state, flag, text);
      identified.push(text);
    }
  });
  return identified;
}

export function getNpcActions(npcId, state) {
  if (npcId === 'ada') {
    const actions = [{ id: 'ask_work', label: '你还记得以前的事吗？' }];
    const recordReady = state.knowledge.ada_identity && state.evidence.master_ar_record && state.evidence.chapel_ar_log;
    const residenceReady = state.knowledge.ada_residence_anchor && hasItem(state, 'unnumbered_key');
    const faceReady = state.knowledge.portrait_face_anchor && hasItem(state, 'unfinished_portrait');
    if (recordReady && !state.flags.ada_name_anchored) actions.push({ id: 'anchor_ada_name', label: '这两个签名，认得吗？' });
    if (residenceReady && !state.flags.ada_residence_anchored) actions.push({ id: 'anchor_ada_residence', label: '给她看旅店的钥匙' });
    if (recordReady && !state.flags.ada_duty_anchored) actions.push({ id: 'anchor_ada_duty', label: '指给她看校准员那一栏' });
    if (faceReady && !state.flags.ada_face_anchored) actions.push({ id: 'anchor_ada_face', label: '把照片翻过来，递给她' });
    actions.push({ id: 'ask_ada_truth', label: '地下室怎么会空着一个位置？' });
    return actions;
  }
  const opener = {
    dorothea:"送来的维修单放哪儿了？",
    arthur:state.repairs.master?"塔底下那道门呢？":"齿轮该怎么装？",
    beatrice:state.repairs.chapel?"六下都齐了吧？":"第四声怎么没了？",
    conrad:state.repairs.tide?"这回水线对了吧？":"潮汐盘怎么调？",
    elias:"这种底片要怎么洗？",florence:"只有名字的缩写，能查到人吗？"
  };
  const actions = [{ id: "ask_work", label: opener[npcId] || "在忙什么？" }];
  if (npcId === "dorothea") {
    actions.push({ id: "ask_rooms", label: "六号房隔壁怎么就到八号了？" });
    if (hasItem(state, "room7_tag") && state.evidence.ledger_gap && !hasItem(state, "unnumbered_key")) actions.push({ id: "exchange_room7_key", label: "把七号房钥匙牌放在柜台上" });
  }
  if (npcId === "arthur") {
    if (state.repairs.master && !state.evidence.master_ar_record) actions.push({ id: "ask_master_record", label: "滚筒上的 A.R. 是谁？" });
    if (state.repairs.master && state.evidence.brake_interface && state.flags.wrench_identified && hasItem(state, "installation_wrench") && !state.flags.arthur_stops_clock) {
      actions.push({ id: "commit_stop_clock", label: "这把扳手正好合适。你来停钟，行吗？" });
    }
  }
  if (npcId === "beatrice") {
    if (state.repairs.chapel) actions.push({ id: "ask_six_bells", label: "楼上的钟锤，什么时候敲？" });
    if (state.repairs.chapel && state.evidence.master_ar_record && state.flags.fork_identified && hasItem(state, "silver_tuning_fork") && !state.flags.beatrice_rings_seventh) {
      actions.push({ id: "commit_seventh_bell", label: "给她看记录和音叉，请她敲第七声" });
    }
  }
  if (npcId === "conrad") {
    if (state.repairs.tide && !hasItem(state, "flashlight")) actions.push({ id: "receive_flashlight", label: "退潮以后，能进灯塔下的洞吗？" });
    if (state.flags.lens_identified && state.evidence.chapel_ar_log && hasItem(state, "spare_lens")) {
      if (!state.flags.light_route_chapel_square) actions.push({ id: "route_surface_light", label: "摊开安装图，请他把副光引到广场" });
      if (state.evidence.inn_roof_reflector && hasItem(state, "spare_lens") && !state.flags.light_route_inn_studio) actions.push({ id: "route_darkroom_light", label: "照着屋顶图，把副光转向照相馆" });
    }
  }
  if (npcId === "elias" && hasItem(state, "cave_negative") && !state.photos.unfinished_portrait) {
    actions.push({ id: "develop_cave_negative", label: "这卷底片泡过水，还能洗吗？" });
  }
  if (npcId === "florence") {
    const toolActions = [
      ["identify_wrench", "installation_wrench", "wrench_identified", "这把扳手的缺口有什么用？"],
      ["identify_fork", "silver_tuning_fork", "fork_identified", "帮我看看这支银音叉。"],
      ["identify_lens", "spare_lens", "lens_identified", "这镜片怎么有两道槽？"],
      ["identify_flashlight", "flashlight", "flashlight_identified", "这手电有什么特别的？"],
    ];
    toolActions.forEach(([actionId, itemId, flagId, label]) => {
      if (hasItem(state, itemId) && !state.flags[flagId]) actions.push({ id: actionId, label });
    });
    if (state.evidence.master_ar_record && state.evidence.chapel_ar_log && !state.flags.ar_records_compared && !state.knowledge.ada_identity) {
      actions.push({ id: "compare_ar_records", label: "这两个 A.R. 是同一个人吗？" });
    }
    if (state.evidence.master_ar_record && state.evidence.chapel_ar_log && state.photos.unfinished_portrait && !state.knowledge.ada_identity) {
      actions.push({ id: "cross_reference_ada", label: "把肖像和两份签名摆在一起" });
    }
    if (!state.evidence.inn_roof_reflector || !state.knowledge.return_exposure) actions.push({ id: "research_return_exposure", label: "查查“回返曝光”和旅店屋顶的镜子" });
  }
  return actions;
}

export function applyNpcAction(npcId, actionId, state) {
  if (npcId === 'ada') {
    const answer = { speaker: 'ada', text: '', puzzle: null };
    if (actionId === 'ask_work') {
      answer.text = state.flags.ada_duty_anchored
        ? '我得等灯塔的光照到广场，主钟停稳，最后一声也敲过，才能在当天的记录上签字。少了我的签名，这一天就算没过完。'
        : '我记得每晚都要等。先看灯塔，再听钟……等到最后，我该做什么来着？';
    }
    else if (actionId === 'anchor_ada_name' && state.knowledge.ada_identity && state.evidence.master_ar_record && state.evidence.chapel_ar_log) {
      state.flags.ada_name_anchored = true;
      answer.text = '这个 R 的尾巴总蹭到下一行。我写字一直这样。艾达……艾达·罗文。';
      addJournal(state, 'identity', '她认出了两个签名。艾达·罗文。');
    } else if (actionId === 'anchor_ada_residence' && state.knowledge.ada_residence_anchor && hasItem(state, 'unnumbered_key')) {
      state.flags.ada_residence_anchored = true;
      answer.text = '七号房。窗户朝湖，夜里钟楼的影子正好落到床尾。这道凹痕……我的拇指刚好放得下。';
      addJournal(state, 'identity', '她记得七号房的窗户朝湖，连钥匙上的凹痕也认得。');
    } else if (actionId === 'anchor_ada_duty' && state.knowledge.ada_identity && state.evidence.master_ar_record && state.evidence.chapel_ar_log) {
      state.flags.ada_duty_anchored = true;
      answer.text = '中央校准员。每天别人签完，我在第七格签。签之前得数一数，人是不是都到齐了。';
      addJournal(state, 'identity', '她在第七格签字，负责最后一次校准。');
    } else if (actionId === 'anchor_ada_face' && state.knowledge.portrait_face_anchor && hasItem(state, 'unfinished_portrait')) {
      state.flags.ada_face_anchored = true;
      answer.text = '主钟前面那个是我。旁边那圈淡淡的影子也留着吧。每次他们把我擦掉，总会剩下一点。';
      addJournal(state, 'identity', '她指着照片里的人说，那是我。');
    } else if (actionId === 'ask_ada_truth') {
      const anchored = ['ada_name_anchored', 'ada_residence_anchored', 'ada_duty_anchored', 'ada_face_anchored'].every((flag) => state.flags[flag]);
      answer.text = anchored
        ? '他们每次都拉那根红杆。六个人能过到星期天，等天一亮，谁也不记得我了。这次，能不能试试旁边那枚白旋钮？我也想去码头。'
        : '我一想起那排相框，脑子里就空了。把签名、钥匙和照片再拿近些，让我看看。';
    } else answer.text = '我想不起来。你手上还有什么能让我看一眼吗？';
    return answer;
  }
  const response = { speaker: npcId, text: "", puzzle: null };
  if (actionId === "ask_work") {
    const lines = {
      arthur: state.repairs.master ? (state.flags.basement_open?"门开了。顺着舱里那段楼梯下去。":"三座钟都走起来，底下的门才开。") : "把三枚齿轮换回合适的槽，红线一齐朝上。底下还有道门，得等三座钟都走了才开。",
      beatrice: state.repairs.chapel ? "齐了。楼上那枚是单挂的，平日报时用不着。" : "每天敲六下，今天偏偏漏了第四下。擒纵销掉了，兴许滚到长椅底下去了。",
      conrad: state.repairs.tide ? "嗯。从左到右，低、中、高。总算能拿它看潮了。" : "桩子上一圈深色的就是水印。照着三根桩，挨个儿调盘上的环。",
      dorothea: "昨晚就搁你书桌上了，三张，一张没少。你收好，别跟房费单子弄混了。",
      elias: "有底片就能试试。先看看有没有重影，拉开反差，最后再处理湖面那道反光。",
      florence: "同名同姓的都能装满一抽屉。只有缩写的话，得找两处签名。能再找张照片就更好。",
    };
    response.text = lines[npcId] || "他正在完成自己的日常工作。";
  } else if (npcId === "dorothea" && actionId === "ask_rooms") {
    response.text = state.flags.room7_key_verified ? "那把钥匙是七号房的。楼上那堵墙，我可真说不清了。" : state.evidence.ledger_gap
      ? "我铺了这么多年的床，怎么就想不起七号那张呢……你要是见着房牌，拿回来给我瞧瞧。"
      : "六号隔壁？那儿一直是堵墙呀。你翻翻柜台上那本簿子。";
  } else if (npcId === "dorothea" && actionId === "exchange_room7_key" && hasItem(state, "room7_tag") && state.evidence.ledger_gap) {
    addItem(state, "unnumbered_key");
    state.flags.room7_key_verified = true;
    learn(state, "ada_residence_anchor", "铜牌的缺口正好对得上。多萝西娅把七号房钥匙给了我。");
    response.text = "这块铜牌……边角都是我擦亮的。你看，跟这把钥匙严丝合缝。收好，别再把它弄丢了。";
  } else if (npcId === "arthur" && actionId === "ask_master_record") {
    addEvidence(state, "master_ar_record", "从修复后的主钟控制台抄下 A.R. 记录：七次连续击发确认终止。");
    response.text = "我也没认出这笔迹。下面这行倒看得清，连敲七次，机器才会停。记下来吧。";
  } else if (npcId === "arthur" && actionId === "commit_stop_clock" && state.repairs.master && state.evidence.brake_interface && state.flags.wrench_identified && hasItem(state, "installation_wrench")) {
    state.flags.arthur_stops_clock = true;
    state.flags.clock_stop_minute=state.minute;
    state.flags.counterweight_raised = true;
    addJournal(state, "commitment", "阿瑟停了主钟，西边的配重升起来了。");
    response.text = "三角口，没错。退后点，我来。……好，擒纵器脱开了。听见没？西边的配重上去了。";
  } else if (npcId === "beatrice" && actionId === "ask_six_bells") {
    response.text = state.flags.beatrice_rings_seventh ? "等机器的信号。你放心，我记得。" : "平日报时只敲六下。教我敲钟的人说过，听见第七声，就该有人走了。";
  } else if (npcId === "beatrice" && actionId === "commit_seventh_bell" && state.repairs.chapel && state.evidence.master_ar_record && state.flags.fork_identified && hasItem(state, "silver_tuning_fork")) {
    state.flags.beatrice_rings_seventh = true;
    addJournal(state, "commitment", "贝娅特丽斯答应亲手敲第七声。");
    response.text = "原来要停的是机器……把音叉给我吧。第七声我来敲。";
  } else if (npcId === "conrad" && actionId === "receive_flashlight" && state.repairs.tide) {
    addItem(state, "flashlight");
    learn(state, "low_tide_cave_known", "潮汐钟修复后，康拉德确认凌晨 02:00–03:00 港口东侧露出维护洞穴，并交出防水手电。");
    response.text = "凌晨两点进去，三点水就回来了。洞在灯塔底下。这手电防水，拿着。";
  } else if (npcId === "conrad" && actionId === "route_surface_light" && state.flags.lens_identified && state.evidence.chapel_ar_log && hasItem(state, "spare_lens")) {
    state.flags.light_route_chapel_square = true;
    state.flags.light_route_inn_studio = false;
    state.flags.conrad_routes_light = true;
    addJournal(state, "commitment", "康拉德把副光引到礼拜堂，经屋顶折回广场。");
    response.text = "航道灯照旧亮着。我把副光往上抬一点……成了，顺着礼拜堂屋顶，正好照到广场。";
  } else if (npcId === "conrad" && actionId === "route_darkroom_light" && state.flags.lens_identified && state.evidence.inn_roof_reflector && hasItem(state, "spare_lens")) {
    state.flags.light_route_inn_studio = true;
    state.flags.light_route_chapel_square = false;
    state.flags.conrad_routes_light = false;
    addJournal(state, "commitment", "副光转向旅店屋顶，落到照相馆西墙。广场暗了。");
    response.text = "航道灯不动。只转这面小镜子。看，光从旅店屋顶拐过去，照着西墙了。";
    syncWorldFlags(state);
  } else if (npcId === "elias" && actionId === "develop_cave_negative" && hasItem(state, "cave_negative")) {
    response.puzzle = "photo";
    response.text = "还能救。先查重影，再拉反差。湖面反光留到最后，别把人脸也给洗没了。";
  } else if (npcId === "florence" && actionId.startsWith("identify_")) {
    const toolActions = {
      identify_wrench: ["installation_wrench", "wrench_identified", "看柄上的三角口。主钟的紧急制动扳手，能把擒纵器脱开。"],
      identify_fork: ["silver_tuning_fork", "fork_identified", "这里刻着 VII。校准礼拜堂第七锤，得用这支音叉。"],
      identify_lens: ["spare_lens", "lens_identified", "找到了，灯塔用的双路镜。多出来的那道槽能分出一束维修用的光。"],
      identify_flashlight: ["flashlight", "flashlight_identified", "港务处的防水手电。清单上写着，进洞用。"],
    };
    const [itemId, flagId, text] = toolActions[actionId] || [];
    if (itemId && hasItem(state, itemId) && !state.flags[flagId]) {
      state.flags[flagId] = true;
      learn(state, flagId, text);
      response.text = text;
    }
  } else if (npcId === "florence" && actionId === "compare_ar_records" && state.evidence.master_ar_record && state.evidence.chapel_ar_log) {
    state.flags.ar_records_compared = true;
    addJournal(state, "evidence", "两处 A.R. 是同一个人的笔迹。还差一张照片。");
    response.text = "一份从主钟塔来，一份从礼拜堂来。你瞧，两个 R 收笔都往下拖。一个人签的。手里有照片吗？我可以对着旧名册找。";
  } else if (npcId === "florence" && actionId === "cross_reference_ada" && state.evidence.master_ar_record && state.evidence.chapel_ar_log && state.photos.unfinished_portrait) {
    state.flags.ar_records_compared = true;
    learn(state, "ada_identity", "旧名册里找到了艾达·罗文。中央校准员，第七位见证人。");
    response.text = "照片翻过来，对，就是这两个字母。名册第七行，Ada Rowan，艾达·罗文。她是镇上的中央校准员。";
  } else if (npcId === "florence" && actionId === "research_return_exposure") {
    addEvidence(state, "inn_roof_reflector", "档案图纸证明旅店屋顶反射器可把备用光导向照相馆西墙。");
    learn(state, "return_exposure", "档案称回返曝光会重新投射最后一次有效记录，但没有说明记录的范围。");
    response.text = "“回返曝光，重放最后一次有效记录。”写到这儿就没了。倒是夹了张图，你看，旅店屋顶那面镜子，正对照相馆西墙。";
  }
  return response;
}

export function completePhotoDevelopment(state) {
  if (!hasItem(state, "cave_negative") || state.photos.unfinished_portrait) return false;
  state.photos.unfinished_portrait = true;
  addItem(state, "unfinished_portrait");
  learn(state, "portrait_face_anchor", "底片洗出来了。主钟前站着一个人，相纸上能辨出“A.R.”。");
  return true;
}

export function completeIdentityFixing(state) {
  const dialogueAnchorsReady = ['ada_name_anchored', 'ada_residence_anchored', 'ada_duty_anchored', 'ada_face_anchored'].every((flag) => state.flags[flag]);
  if (!dialogueAnchorsReady) return false;
  const ready = Boolean(
    state.knowledge.ada_identity
    && state.knowledge.ada_residence_anchor
    && state.knowledge.portrait_face_anchor
    && state.evidence.master_ar_record
    && state.evidence.chapel_ar_log
    && hasItem(state, "unfinished_portrait")
    && hasItem(state, "unnumbered_key"),
  );
  if (!ready || state.photos.fixed_portrait) return false;
  state.photos.fixed_portrait = true;
  addItem(state, "fixed_portrait");
  learn(state, "ada_fixed", "艾达的照片定好了。就算再回到星期六，照片也能留下。");
  syncNpcSchedules(state);
  return true;
}

export function installAdaPortrait(state) {
  if (!hasItem(state, "fixed_portrait")) return false;
  state.flags.slot_seven_filled = true;
  state.photos.fixed_portrait_installed = true;
  addJournal(state, "world", "艾达·罗文的定影肖像进入第七见证位。红色删除杆失去电源，白色继续旋钮从面板下弹出。");
  syncNpcSchedules(state);
  return true;
}

export function surfaceProtocolReady(state) {
  return Boolean(state.flags.conrad_routes_light && state.flags.arthur_stops_clock && state.flags.beatrice_rings_seventh);
}

export function describeMissingIdentityAnchors(state) {
  return [
    [state.flags.ada_name_anchored, '姓名　请她辨认两份签名'],
    [state.flags.ada_residence_anchored, '住处　给她看七号房钥匙'],
    [state.flags.ada_duty_anchored, '职责　给她看校准记录'],
    [state.flags.ada_face_anchored, '面孔　把洗好的肖像递给她'],
  ].filter(([ok]) => !ok).map(([, label]) => label);
}
