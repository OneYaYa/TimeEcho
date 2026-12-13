import {bindPanel} from "./controls.js";
import AIService from "./ai.js";
import { AudioManager } from "./audio.js";
import {
  WorldRenderer,
  movePlayer,
  nearby, settle,
  resolveScene,
  updateNpcMovement,
} from "./renderer.js";
import {
  addEvidence,
  addItem,
  addJournal,
  advanceTravel,
  advanceWorld,
  applyNpcAction,
  completeIdentityFixing,
  completePhotoDevelopment,
  createInitialState,
  getNpcActions,
  hasItem,
  installAdaPortrait,
  learn,
  markRepair,
  normalizeLoadedState,
  resetLoop,
  surfaceProtocolReady,
  syncNpcSchedules,
  syncWorldFlags,
} from "./simulation.js";
import GameUI from "./ui.js";

const KEY_BINDINGS = {
  ArrowUp: "up", w: "up", W: "up",
  ArrowDown: "down", s: "down", S: "down",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
};

const FREE_DIALOGUE_PLOT_ACTIONS = new Set([
  "exchange_room7_key",
  "ask_master_record",
  "commit_stop_clock",
  "commit_seventh_bell",
  "receive_flashlight",
  "route_surface_light",
  "route_darkroom_light",
  "develop_cave_negative",
  "identify_wrench",
  "identify_fork",
  "identify_lens",
  "identify_flashlight",
  "compare_ar_records",
  "cross_reference_ada",
  "research_return_exposure",
  "anchor_ada_name",
  "anchor_ada_residence",
  "anchor_ada_duty",
  "anchor_ada_face",
]);

function conversationParts(message, recentDialogue = []) {
  const clean = (value) => String(value || "").toLowerCase().replace(/\s+/g, "");
  const historic = recentDialogue.map((entry) => clean(entry?.player));
  const current = clean(message);
  return {
    turns: [...historic, current],
    current,
    previous: historic.at(-1) || "",
    corpus: [...historic, current].join(""),
  };
}

function isAssertiveTurn(turn) {
  return !["吗", "是不是", "是否", "难道", "为什么", "怎么会"]
    .some((marker) => turn.includes(marker));
}

function wasPresented(parts, objectWords) {
  const presentationWords = [
    "给你看", "让你看", "给你", "递给", "交给", "拿去", "出示", "拿出",
    "放在你面前", "放在桌", "放柜台", "这是", "这把", "这枚", "这张",
    "这份", "这两份", "我把", "我带来", "我带了",
  ];
  if (parts.turns.some((turn) => (
    objectWords.some((word) => turn.includes(word))
    && presentationWords.some((word) => turn.includes(word))
  ))) return true;
  return presentationWords.some((word) => parts.current.includes(word))
    && objectWords.some((word) => parts.previous.includes(word));
}

function recordsPresented(parts) {
  const both = wasPresented(parts, ["两份a.r", "两份ar", "两份记录", "两份原件"]);
  const master = wasPresented(parts, ["主钟记录", "主钟a.r", "主钟ar", "终止记录"]);
  const chapel = wasPresented(parts, ["礼拜堂记录", "礼拜堂日志", "安装记录", "礼拜堂a.r", "礼拜堂ar"]);
  return both || (master && chapel);
}

function beatriceCommitStatus(message, recentDialogue = []) {
  const parts = conversationParts(message, recentDialogue);
  const recordPresented = wasPresented(parts, [
    "终止记录", "主钟记录", "a.r.记录", "a.r记录", "ar记录", "七次连续击发记录",
  ]);
  const forkPresented = wasPresented(parts, ["银音叉", "银色音叉", "音叉", "校准器"]);
  const protocolExplained = parts.turns.some((turn) => (
    isAssertiveTurn(turn)
    && ["连续七次", "七次机械钟声", "第七声"].some((word) => turn.includes(word))
    && turn.includes("终止")
    && ["确认", "信号", "机械", "协议", "程序"].some((word) => turn.includes(word))
  ));
  const requested = ["第七声", "第七锤", "七声"].some((word) => parts.current.includes(word))
    && ["能不能", "请你", "由你", "你来", "敲", "完成", "执行", "答应"]
      .some((word) => parts.current.includes(word));
  return {
    recordPresented,
    forkPresented,
    protocolExplained,
    requested,
    ready: recordPresented && forkPresented && protocolExplained,
  };
}

function beatriceRefusal(message, recentDialogue) {
  const status = beatriceCommitStatus(message, recentDialogue);
  if (!status.requested || status.ready) return null;
  if (status.recordPresented && status.forkPresented) {
    return "音叉和记录我看过了。可你得先告诉我，连敲七次，是要让什么停下来？";
  }
  return "从小就有人告诫我，第七声是送终的。你说它另有用处，能把主钟的记录和那支银音叉拿来给我看吗？";
}

function authoredFreeDialogueReply(npcId, state, message, recentDialogue) {
  const { current } = conversationParts(message, recentDialogue);
  const hasAny = (words) => words.some((word) => current.includes(word));
  const requestWords = ["能不能", "请你", "帮我", "给我", "由你", "你来", "执行", "答应"];
  const statesPossession = hasAny(["我有", "我带着", "我带了", "我这里有", "在我背包", "我拿到了"]);

  if(npcId==="dorothea"&&hasAny(["登记簿","扳手"])&&hasAny(["在哪","哪里","哪儿","去哪找"])){
    return hasItem(state,"installation_wrench")?"簿子就在柜台上。扳手你拿过了，摸摸你的工具袋。":"都在楼下柜台上。簿子压在左边，扳手搁右边。";
  }
  if (statesPossession) {
    if (npcId === "dorothea" && hasAny(["七号房钥匙牌", "七号钥匙牌", "七号铜牌"])) {
      return state.flags.room7_key_verified?"嗯，钥匙已经交给你了。":"放到柜台上吧。咱们一起翻翻登记簿。";
    }
    if (npcId === "arthur" && current.includes("扳手")) {
      return "先请档案馆查查型号。再看地下室那个三角口，合得上我来停。";
    }
    if (npcId === "beatrice" && hasAny(["终止记录", "音叉", "校准器"])) {
      return "拿近些。还有，那七声究竟是给谁听的？";
    }
    if (npcId === "conrad" && hasAny(["透镜", "镜片", "安装日志", "光路图"])) {
      return "把镜片和图纸摊开。光从哪儿拐，落在哪儿？航道上可不能断了灯。";
    }
    if (npcId === "elias" && hasAny(["底片", "胶片"])) {
      return "先别碰药水。捏着边，放到台子上，让我看看受潮没有。";
    }
    if (npcId === "florence" && hasAny(["工具", "扳手", "音叉", "透镜", "镜片", "手电"])) {
      return "先挑一件放在索引卡旁边。我要对照上面的刻痕。";
    }
    if (npcId === "florence" && hasAny(["a.r", "ar", "主钟记录", "礼拜堂记录", "两份记录"])) {
      return "两份都摊开吧，主钟的放左边，礼拜堂的放右边。";
    }
  }

  if (npcId === "dorothea" && !hasItem(state, "unnumbered_key")
    && hasAny(["无编号钥匙", "没有编号的钥匙", "柜台钥匙"])
    && hasAny(["给我", "拿走", "交给我", "借我", "能不能"])) {
    return "钥匙可不能随便借。你真见过七号房的铜牌？带来跟这把比比看。";
  }
  if (npcId === "arthur" && !state.flags.arthur_stops_clock
    && hasAny(["停钟", "停止母钟", "制动母钟"]) && hasAny(requestWords)) {
    return "先查扳手的型号，再看地下室的制动口。两处都对得上，我才敢停。";
  }
  if (npcId === "beatrice" && !state.flags.beatrice_rings_seventh) {
    const refusal = beatriceRefusal(message, recentDialogue);
    if (refusal) return refusal;
  }
  if (npcId === "conrad") {
    const asksRoute = hasAny(["光路", "导向", "照到", "转向", "调整灯塔"])
      && hasAny(requestWords);
    if (asksRoute && hasAny(["照相馆", "西墙", "旅店", "备用光"])
      && !state.flags.light_route_inn_studio) {
      return "旅店那面镜子能照到西墙？图纸给我看看。还得有双路镜，航道上不能断光。";
    }
    if (asksRoute && !state.flags.light_route_chapel_square) {
      return "先给我看礼拜堂的安装图和双路镜。副光得折回广场，主灯还得照着航道。";
    }
  }
  if (npcId === "elias" && !state.photos.unfinished_portrait
    && hasAny(["显影", "冲洗", "处理底片"]) && hasAny(requestWords)) {
    return "行，底片递给我看看。泡过水的得先查重影。";
  }
  if (npcId === "florence") {
    const asksTool = hasAny(["工具", "扳手", "音叉", "镜片", "透镜", "手电"])
      && hasAny(["鉴定", "什么用途", "做什么用", "看看", "检查"]);
    if (asksTool) {
      return "放在这张卡边上吧。只差一道槽，型号就差出去好几页。";
    }
    const asksRecords = hasAny(["a.r", "ar", "两份记录", "主钟记录", "礼拜堂记录"])
      && hasAny(["核验", "对照", "比对", "帮我查", "确认"]);
    if (asksRecords && !state.knowledge.ada_identity) {
      return "先拿主钟和礼拜堂的记录来比比签名。要查全名，最好再带张照片。";
    }
  }
  if (npcId === "ada") {
    if (!state.flags.ada_name_anchored && hasAny(["你是谁", "你叫什么", "介绍自己"])) {
      return "我记得有人在楼下叫我。可他叫的是什么来着……";
    }
    if (!state.flags.ada_name_anchored && hasAny(["艾达", "ada", "罗文", "你的名字", "姓名"])) {
      return "好像在哪儿听过。你说我签过两次名，能给我看看吗？";
    }
    if (!state.flags.ada_residence_anchored && hasAny(["七号房", "7号房", "你的住处", "你住"])) {
      return "我只记得窗外有水。你手里那把钥匙，能让我摸摸吗？";
    }
    if (!state.flags.ada_duty_anchored && hasAny(["中央校准员", "第七见证人", "你的职责", "你的工作"])) {
      return "我记得要在第七格签字。上头那一栏写的什么？让我看看。";
    }
    if (!state.flags.ada_face_anchored && hasAny(["你的脸", "你的面孔", "肖像里是你", "照片里是你"])) {
      return "让我自己看一眼吧。把照片拿近些。";
    }
  }
  return null;
}

function conversationActionTriggered(actionId, message, recentDialogue) {
  const parts = conversationParts(message, recentDialogue);
  const hasCurrent = (words) => words.some((word) => parts.current.includes(word));
  const asksCheck = hasCurrent([
    "帮我查", "帮我确认", "帮我核对", "核验", "对照", "比对", "看看",
    "检查", "鉴定", "认领",
  ]);
  const hasRecords = recordsPresented(parts);

  if (actionId === "exchange_room7_key") {
    return wasPresented(parts, ["七号房钥匙牌", "七号钥匙牌", "七号铜牌", "7号房钥匙牌", "7号铜牌"]);
  }
  if (actionId === "ask_master_record") {
    return hasCurrent(["控制台", "七信号", "主钟记录", "终止记录"])
      && hasCurrent(["查看", "检查", "解释", "读取", "是什么", "看看", "告诉我"]);
  }
  if (actionId === "commit_stop_clock") {
    const wrench = wasPresented(parts, ["安装扳手", "制动扳手", "紧急制动扳手", "扳手"]);
    const interfaceExplained = ["制动接口", "紧急制动接口", "地下室接口"].some((word) => parts.corpus.includes(word));
    const requested = hasCurrent(["停钟", "停止母钟", "制动母钟"])
      && hasCurrent(["请你", "由你", "你来", "执行", "答应", "能不能", "可以"]);
    return wrench && interfaceExplained && requested;
  }
  if (actionId === "commit_seventh_bell") {
    const status = beatriceCommitStatus(message, recentDialogue);
    return status.ready && status.requested;
  }
  if (actionId === "receive_flashlight") {
    return hasCurrent(["洞穴", "最低潮", "手电", "照明", "两点", "2点"])
      && hasCurrent(["怎么", "哪里", "什么时候", "进入", "进去", "给我", "借我", "需要", "带什么"]);
  }
  if (["route_surface_light", "route_darkroom_light"].includes(actionId)) {
    const lens = wasPresented(parts, ["备用透镜", "双路透镜", "双路维修透镜", "双槽镜", "双路径维修透镜", "镜片"]);
    const safeSplit = parts.turns.some((turn) => (
      isAssertiveTurn(turn)
      && ["副光", "双路", "维修光"].some((word) => turn.includes(word))
      && ["主光不动", "不关闭主光", "不影响主航道", "保留主航道", "不会熄灭主光", "不中断主光"]
        .some((word) => turn.includes(word))
    ));
    const requested = hasCurrent(["光路", "导向", "照到", "转向", "建立", "调整"])
      && hasCurrent(["请你", "帮我", "你来", "执行", "现在", "可以"]);
    if (actionId === "route_surface_light") {
      const log = wasPresented(parts, ["礼拜堂安装日志", "礼拜堂安装记录", "a.r.安装记录", "a.r安装记录"]);
      return lens && log && safeSplit
        && parts.corpus.includes("礼拜堂") && parts.corpus.includes("广场") && requested;
    }
    const routeEvidence = wasPresented(parts, ["屋顶光路图", "旅店屋顶记录", "屋顶反射器记录", "回返曝光档案"]);
    return lens && routeEvidence && safeSplit && parts.corpus.includes("旅店")
      && ["照相馆", "西墙"].some((word) => parts.corpus.includes(word)) && requested;
  }
  if (actionId === "develop_cave_negative") {
    return wasPresented(parts, ["洞穴底片", "受潮底片", "旧底片", "胶片", "底片"])
      && hasCurrent(["显影", "冲洗", "处理", "检查"]);
  }
  const tools = {
    identify_wrench: ["安装扳手", "制动扳手", "扳手"],
    identify_fork: ["银色音叉", "银音叉", "音叉"],
    identify_lens: ["备用透镜", "双槽镜", "镜片", "透镜"],
    identify_flashlight: ["防水手电", "手电筒", "手电"],
  };
  if (tools[actionId]) {
    return wasPresented(parts, tools[actionId])
      && (asksCheck || hasCurrent(["这是什么", "什么用途", "做什么用"]));
  }
  if (actionId === "compare_ar_records") {
    return hasRecords && (asksCheck || wasPresented(parts, ["两份a.r", "两份ar", "两份记录", "两份原件"]));
  }
  if (actionId === "cross_reference_ada") {
    return hasRecords
      && wasPresented(parts, ["未完成肖像", "残缺肖像", "肖像", "照片", "影像"])
      && asksCheck;
  }
  if (actionId === "research_return_exposure") {
    return hasCurrent(["回返曝光", "屋顶光路", "屋顶反射器"])
      && hasCurrent(["查", "找", "研究", "解封", "看看", "下一步"]);
  }
  if (["anchor_ada_name", "anchor_ada_duty"].includes(actionId)) {
    const archive = ["档案", "名册", "交叉核验"].some((word) => parts.corpus.includes(word));
    if (actionId === "anchor_ada_name") {
      return hasRecords && archive
        && hasCurrent(["艾达", "ada", "罗文", "姓名", "名字"])
        && hasCurrent(["你叫", "这是你的", "确认", "认领", "记起来"]);
    }
    return hasRecords && archive
      && hasCurrent(["中央校准员", "第七见证人", "职责", "工作"])
      && hasCurrent(["你是", "确认", "认领", "记起来", "负责"]);
  }
  if (actionId === "anchor_ada_residence") {
    const key = wasPresented(parts, ["无编号钥匙", "七号钥匙", "七号房钥匙"]);
    const chain = ["登记簿缺失", "登记簿第七行", "缺失行"].some((word) => parts.corpus.includes(word))
      && ["七号房", "7号房"].some((word) => parts.corpus.includes(word));
    return key && chain && hasCurrent(["七号房", "7号房", "住处", "住过"])
      && hasCurrent(["你住", "你的房间", "确认", "认领", "记起来"]);
  }
  if (actionId === "anchor_ada_face") {
    return wasPresented(parts, ["未完成肖像", "残缺肖像", "肖像", "照片", "面孔"])
      && hasCurrent(["肖像", "照片", "面孔", "脸"])
      && hasCurrent(["是你", "你的", "确认", "认领", "记起来"]);
  }
  return false;
}

function inferFreeDialogueAction(npcId, message, recentDialogue, offeredActions) {
  const orderedActions = [...offeredActions].sort((left, right) => (
    Number(right.id === "cross_reference_ada")
    - Number(left.id === "cross_reference_ada")
  ));
  return orderedActions.find((action) => (
    action.id !== "continue_conversation"
    && conversationActionTriggered(action.id, message, recentDialogue)
  ))?.id || null;
}

function isSupportedNpcHistory(npcId, entry) {
  const compact = JSON.stringify(entry ?? "").replace(/\s+/g, "");
  if (npcId === "dorothea" && compact.includes("旅店") && [
      "存在一扇一直没有编号的门",
      "确实有一扇一直没有编号的门",
      "旅店里那扇一直没有编号的门",
      "旅店内的无编号门",
    ].some((fragment) => compact.includes(fragment))) return false;
  if (npcId === "arthur" && [
      "然后告诉我档案确认的操作",
      "怎样避免锁死主轮",
      "它断开哪一段机构，怎样避免锁死主轮",
      "并说明它如何在卸压状态下断开主擒纵",
    ].some((fragment) => compact.includes(fragment))) return false;
  if (npcId === "beatrice" && [
      "宣告某个记录已经结束",
      "只在某项记录被宣告结束时落下",
    ].some((fragment) => compact.includes(fragment))) return false;
  if (npcId === "dorothea" && [
      "要不要先喝点热的",
      "要不要我给你倒杯热水",
      "顺便把前台那三份委托单",
      "要是你是来办入住或者看委托单",
    ].some((fragment) => compact.includes(fragment))) return false;
  if (npcId === "florence" && [
      "我知道你带着它们。可我还没看到原件",
      "我现在只能说“有这个可能”",
    ].some((fragment) => compact.includes(fragment))) return false;
  return true;
}

export class Game {
  constructor(content, ai = null) {
    this.content = content;
    this.ai = ai || new AIService({ timeoutMs: 12000 });
    this.ui = new GameUI(content);
    this.audio = new AudioManager();
    this.renderer = new WorldRenderer(document.getElementById("game-canvas"), content);
    this.state = null;
    this.started = false;
    this.keys = new Set();
    this.lastFrame = performance.now();
    this.lastUiUpdate = 0;
    this.currentConversationNpc = null;
    this.saveKey = content.game.saveKey || "time-echo-save-v1";
    this.frame = this.frame.bind(this);

    this.ui.bindGameActions({
      newGame: () => this.loadRaw() ? this.ui.openModal("replace-modal") : this.newGame(),
      continueGame: () => this.continueGame(),
      openArchive: () => this.ui.renderArchive(this.loadRaw()),
      openJournal: () => this.state && this.ui.renderJournal(this.state),
      toggleSound: () => this.toggleSound(),
      save: () => this.save(true),
      restartAfterEnding: () => this.restartAfterEnding(),
    });
    bindPanel(this);
    this.bindControls();
  }

  initialize() {
    this.ui.finishLoading(Boolean(this.loadRaw()));
    requestAnimationFrame(this.frame);
  }

  loadRaw() {
    try { return JSON.parse(localStorage.getItem(this.saveKey) || "null"); }
    catch { return null; }
  }

  newGame() {
    this.keys.clear(); this.selection=null;
    this.state = createInitialState(this.content);
    this.state.cinematic = "prologue";
    this.started = true;
    this.lastHint=null;
    this.ui.showGame();
    this.ui.update(this.state);
    this.ui.openPrologue(() => {
      this.state.cinematic = null;
      this.ui.showBanner(this.scene);
      this.save(false);
    });
  }

  continueGame() {
    const raw = this.loadRaw();
    if (!raw) return this.newGame();
    this.keys.clear(); this.selection=null;
    this.state = normalizeLoadedState(raw, this.content);
    if(raw.cinematic==='reset'||this.state.loopElapsed>=1435)this.state=resetLoop(this.state,this.content);
    settle(this.state.player,this.scene);
    this.started = true;
    this.lastHint=null;
    this.ui.showGame();
    this.ui.update(this.state);
    this.ui.showBanner(this.scene);
    if(this.state.endingId)this.ui.showEnding(this.state.endingId);
  }

  restartAfterEnding() {
    document.getElementById("ending-modal").classList.add("hidden");
    const persistent = {
      seed: this.state.seed,
      rngState: this.state.rngState,
      loopCount: this.state.loopCount + 1,
      knowledge: this.state.knowledge,
      photos: this.state.photos,
      journal: this.state.journal.filter(e=>e.persistent!==false),
      npcNotes: {},
    };
    this.state = createInitialState(this.content, persistent);
    this.started = true;
    this.lastHint=null;
    this.ui.showGame();
    this.ui.update(this.state);
    this.save(false);
  }

  get scene() {
    if (!this.state) return null;
    return resolveScene(this.content, this.state.regionId, this.state.placeId);
  }

  bindControls() {
    const unlockAudio = () => this.audio.unlock();
    document.addEventListener('pointerdown', unlockAudio, { once: true });
    document.addEventListener('keydown', unlockAudio, { once: true });
    document.addEventListener("keydown", (event) => {
      if (event.defaultPrevented||this.transit)return;
      const tag = event.target?.tagName?.toLowerCase();
      const typing = tag === "input" || tag === "textarea";
      if (!typing && this.started && !this.ui.hasBlockingModal() && KEY_BINDINGS[event.key]) {
        if(!event.repeat)this.stepMotion();
        this.keys.add(KEY_BINDINGS[event.key]);
        if (this.started) event.preventDefault();
      }
      if (!this.started || typing) return;
      if ((event.key === "e" || event.key === "E") && !event.repeat && !this.ui.hasBlockingModal()) {
        event.preventDefault();
        this.interact();
      }
      if (["j","m"].includes(event.key.toLowerCase()) && !event.repeat && !this.ui.hasBlockingModal()) {
        event.preventDefault();
        this.ui.renderJournal(this.state,event.key.toLowerCase()==="m"?"map":"orders");
      }
    });
    document.addEventListener("keyup", (event) => {
      if (KEY_BINDINGS[event.key]) {
        this.stepMotion();
        this.keys.delete(KEY_BINDINGS[event.key]);
      }
    });
    window.addEventListener("blur", () => this.keys.clear());
    document.addEventListener("visibilitychange", () => {
      this.keys.clear();
      window.__timeEchoShift=false;
      this.motionTime=this.lastFrame=performance.now();
    });
  }

  frame(now) {
    // Keep the clock independent of refresh rate. Collision checks substep long moves.
    const delta = document.hidden ? 0 : Math.min(1.5, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.started && this.state) {
      const settings=!document.getElementById("settings-modal").classList.contains("hidden");
      if(settings){requestAnimationFrame(this.frame);return;}
      this.stepMotion();
      const events = advanceWorld(this.state, this.content, delta);
      updateNpcMovement(this.state, this.content, delta);
      const movementKeys = ['up', 'down', 'left', 'right'];
      this.audio.update(this.scene, this.state, delta, {
        moving: !this.ui.hasBlockingModal() && movementKeys.some((key) => this.keys.has(key)),
        running: window.__timeEchoShift === true,
      });
      this.handleWorldEvents(events);
      this.updateInteractionHint();
      this.renderer.render(this.state, delta);
      if (now - this.lastUiUpdate > 120) {
        this.lastUiUpdate = now;
        this.ui.update(this.state);
      }
    }
    requestAnimationFrame(this.frame);
  }

  // Count the actual duration of key presses even between two slow frames.
  stepMotion(){
    const now=performance.now();
    const elapsed=Math.min(1.5,(now-(this.motionTime??now))/1000);
    this.motionTime=now;
    if(this.started && !document.hidden && !this.transit && !this.ui.hasBlockingModal() && !this.state.cinematic && !this.state.endingId){
      this.updateMovement(elapsed);
    }else this.renderer.setMoving(false);
  }

  updateMovement(delta) {
    let dx = (this.keys.has("right") ? 1 : 0) - (this.keys.has("left") ? 1 : 0);
    let dy = (this.keys.has("down") ? 1 : 0) - (this.keys.has("up") ? 1 : 0);
    const length = Math.hypot(dx, dy);
    const running = this.keys.has("run");
    // Shift state is read directly because it may be pressed before a movement key.
    const shift = window.__timeEchoShift === true;
    const isRunning = running || shift;
    if (length) {
      dx /= length; dy /= length;
      const speed = isRunning ? 164 : 96;
      const moved = movePlayer(this.state, this.scene, dx * speed * delta, dy * speed * delta);
      if (moved) {
        this.selection=null;
        if (Math.abs(dx) > Math.abs(dy)) this.state.player.facing = dx > 0 ? "right" : "left";
        else this.state.player.facing = dy > 0 ? "down" : "up";
      }
      this.renderer.setMoving(moved, isRunning);
    } else this.renderer.setMoving(false, false);
  }

  candidates() {
    return this.state && this.scene ? nearby(this.state,this.scene,this.content) : [];
  }
  cycle(){
    const choices=this.candidates();
    if(choices.length<2)return;
    const at=Math.max(0,choices.findIndex(t=>t.id===this.selection));
    this.selection=choices[(at+1)%choices.length].id;
    this.updateInteractionHint();
  }
  updateInteractionHint() {
    const target=this.getInteractionTarget();
    this.renderer.targetId=target?.id;
    const hint=target ? [target.id,target.label,target.count].join('|') : '';
    if(this.lastHint!==hint)this.ui.setInteraction(target);
    this.lastHint=hint;
  }
  getInteractionTarget() {
    const items=this.candidates();
    const target=items.find(o=>o.id===this.selection)||items[0];
    return target?{...target,count:items.length}:null;
  }

  interact() {
    if(this.transit||this.state.cinematic||this.state.endingId||this.ui.hasBlockingModal())return;
    const target = this.getInteractionTarget();
    if (!target) return;
    this.audio.play(target.type === "portal" ? "travel" : "talk");
    if (target.type === "npc") this.openConversation(target.value.profile);
    else if (target.type === "landmark") this.interactLandmark(target.value);
    else this.travel(target.value);
  }

  travel(portal) {
    if (portal.id === "enter_low_tide_cave" && !hasItem(this.state, "flashlight")) {
      this.ui.inspect("退潮洞口", "洞口已经露出，但里面没有自然光。康拉德也许有适合下水维护的照明工具。");
      return;
    }
    this.transit=true;
    this.selection=null;
    this.ui.fade(true);
    setTimeout(() => {
      this.transit=false;
      if(!this.started||this.state.cinematic||portal.revealFlag&&!this.state.flags[portal.revealFlag]){
        this.ui.fade(false);return;
      }
      const events = advanceTravel(this.state, this.content, Number(portal.travelSeconds || 0));
      this.state.regionId = portal.targetRegionId || this.state.regionId;
      this.state.placeId = portal.targetPlaceId || portal.targetRegionId || this.state.regionId;
      this.state.player.x = Number(portal.spawn?.x ?? 384);
      this.state.player.y = Number(portal.spawn?.y ?? 350);
      this.state.player.facing = portal.spawn?.facing || "down";
      settle(this.state.player,this.scene);
      syncNpcSchedules(this.state, this.content);
      this.ui.update(this.state);
      this.ui.showBanner(this.scene);
      this.motionTime=performance.now();
      this.lastHint=null;
      this.ui.setInteraction?.(null);
      this.ui.fade(false);
      this.handleWorldEvents(events);
      this.save(false);
    }, 230);
  }

  interactLandmark(landmark) {
    const id = landmark.id;
    const done = (title, text, extra = "") => {
      this.ui.inspect(title || landmark.label || "现场记录", text || landmark.description || "", extra);
      this.ui.update(this.state);
      this.save(false);
    };
    if (id === "repair_orders") {
      this.state.flags.repair_orders_read = true;
      addJournal(this.state, "order", "接受三份维修委托：主钟、礼拜堂六声钟、港口潮汐钟。");
      done("三份维修委托", "广场主钟、礼拜堂的六声钟、港口的潮汐钟。三张单子盖着不同的章，签发时间却一分不差。",
        '<p class="pencil-note">星期六　06:00</p>');
    } else if (id === "player_journal") {
      this.ui.renderJournal(this.state);
    } else if(id==="player_bed"){
      this.state.flags.rested_in_room=true;
      const events=advanceTravel(this.state,this.content,15);
      this.handleWorldEvents(events);
      if(!this.state.cinematic)done("八号房床铺","眯了半小时。炉子里还有火。");
    } else if(id==="player_memory_board"){
      this.ui.renderJournal(this.state,"evidence");
    } else if (id === "inn_ledger") {
      addEvidence(this.state, "ledger_gap", "旅店的登记簿少了一行，刚好夹在六号和八号之间。");
      done("登记簿缺失行", "六号房底下有一条细缝。翻到背面，能看见整行纸都被人裁走了。");
    } else if (id === "installation_wrench_pickup") {
      if (!hasItem(this.state, "installation_wrench")) {
        addItem(this.state, "installation_wrench");
        addJournal(this.state, "item", "在旅店柜台拿了把扳手。柄上有个三角口。", false);
      }
      done("安装扳手", "柄上的三角口磨得很亮。也许能在档案馆的工具索引里查到。");
    } else if (id === "unnumbered_key_rack") {
      done("无编号钥匙", hasItem(this.state, "unnumbered_key") ? "那只挂钩已经空了。钥匙在我口袋里。" : "多萝西娅伸手挡了一下。“这把没挂牌子。等找回配套的铜牌，我才敢把它借出去。”");
    } else if (["square_clock_face", "master_clock_mechanism"].includes(id)) {
      if (this.state.repairs.master) done(this.state.flags.arthur_stops_clock?"停下的主钟":"重新运转的主钟", this.state.flags.arthur_stops_clock?"指针停在阿瑟扣下制动的那一分钟。":"三道红线每转一圈都在十二点重合。数到第七拍，里头轻轻空响了一下。");
      else this.ui.openPuzzle("master", this.state, () => { markRepair(this.state, "master"); this.audio.play("event"); this.ui.update(this.state); this.save(false); });
    } else if (id === "master_console") {
      if (!this.state.repairs.master) done("七信号控制台", "滚筒卡住了。得先让主钟里的三枚齿轮转起来。");
      else {
        addEvidence(this.state, "master_ar_record", "主钟控制台恢复后显示：A.R.，七次连续击发确认终止。");
        done("A.R. 终止记录", "滚筒上刻着“连续击发七次，确认终止”，落款是“A.R.”。第七盏灯旁边，只剩下固定铭牌的两个螺丝孔。");
      }
    } else if (id === "silver_tuning_fork_pickup") {
      if (!hasItem(this.state, "silver_tuning_fork")) { addItem(this.state, "silver_tuning_fork"); addJournal(this.state, "item", "在主钟舱地面捡到刻着 VII 的银色音叉。", false); }
      done("银色音叉", "柄上刻着 VII。轻轻一敲，礼拜堂那边也响了一下。拿去档案馆问问。");
    } else if (id === "chapel_clock_mechanism") {
      if (this.state.repairs.chapel) done("六锤擒纵机构", "六枚钟锤已经按同一节拍工作。独立的第七锤仍不在这条传动链上。 ");
      else this.ui.openPuzzle("chapel", this.state, () => { markRepair(this.state, "chapel"); this.audio.play("event"); this.ui.update(this.state); this.save(false); });
    } else if (id === "missing_pin") {
      if (!hasItem(this.state, "chapel_pin")) { addItem(this.state, "chapel_pin"); addJournal(this.state, "item", "在礼拜堂长椅下找到第四枚擒纵销。", false); }
      done("黄铜擒纵销", "这是一枚普通维修件，尺寸与六锤机构的第四个空槽完全吻合。 ");
    } else if (id === "chapel_rope") {
      done("试钟绳", this.state.repairs.chapel ? "你拉下绳索。六声铜音依次越过屋梁；第六声后，上方另有一枚钟锤轻轻晃动，却没有落下。" : "绳索带出五声完整钟响，第四拍只剩一记木制限位器的空响。 ");
    } else if (id === "chapel_install_log") {
      addEvidence(this.state, "chapel_ar_log", "礼拜堂钟楼安装记录：A.R. 将屋顶反射器的灯塔光路引向中央广场。");
      done("礼拜堂 A.R. 安装记录", "纸上画了一条折线，从灯塔到礼拜堂屋顶，再折回广场。右下角签着 A.R.。");
    } else if (id === "room7_tag_pickup") {
      if (!hasItem(this.state, "room7_tag")) { addItem(this.state, "room7_tag"); addJournal(this.state, "item", "在礼拜堂钟楼地板缝里找到旅店七号房钥匙牌。", false); }
      done("七号房钥匙牌", "拇指一蹭，铜锈底下露出一个 7。跟旅店柜台上那几块牌子一模一样。");
    } else if (id === "seventh_hammer") {
      if(hasItem(this.state,"silver_tuning_fork")&&this.state.flags.fork_identified){
        this.state.flags.seventh_hammer_calibrated=true;
        done(landmark.label,"音叉卡进凹槽。锤架和吊绳一起颤了几下。最后这声钟，得请贝娅特丽斯来敲。");
      }else done("独立第七锤", "锤架下方有一道叉形的凹槽。主钟舱里好像有件东西，形状跟它很像。");
    } else if(id==="belfry_calibration_rope"){
      const f=this.state.flags;
      if(f.seventh_hammer_calibrated&&f.beatrice_rings_seventh){
        f.seventh_signal_ready=true;
        done(landmark.label,"绳子绷紧了。贝娅特丽斯握着绳尾，等最后的信号。");
      }else done(landmark.label,f.seventh_hammer_calibrated?"绳子绷紧了。去问问司钟人，什么时候能敲。":"拉了个空。锤架底下有个槽，得先找准配套的工具。");
    } else if (id === "spare_lens_pickup") {
      if (!hasItem(this.state, "spare_lens")) { addItem(this.state, "spare_lens"); addJournal(this.state, "item", "从港口沙滩捡到带双导轨的厚镜片。", false); }
      done("双槽备用镜片", "边缘有两道槽，像是能把光分成两束。去档案馆查查型号。");
    } else if (["tide_clock", "tide_test_console"].includes(id)) {
      if (this.state.repairs.tide) done("恢复的潮汐钟", "盘上的水线和三根桩子对上了。最低潮在星期日凌晨两点到三点。");
      else this.ui.openPuzzle("tide", this.state, () => { markRepair(this.state, "tide"); this.audio.play("event"); this.ui.update(this.state); this.save(false); });
    } else if (id.startsWith("dock_post_")) {
      done(landmark.label, landmark.description);
    } else if (id === "lighthouse_router") {
      done("灯塔光路控制器", this.state.flags.light_route_inn_studio ? "副光绕过旅店屋顶，照着银盐巷照相馆的西墙。" : "旁边贴了张字条。“调灯找康拉德。请带上查过型号的镜片和安装图。”");
    } else if (id === "cave_negative_pickup") {
      if (!hasItem(this.state, "flashlight")) done("岩缝里的暗影", "黑漆漆的，摸到一片又凉又滑的东西。得有支手电。");
      else {
        if (!hasItem(this.state, "cave_negative")) { addItem(this.state, "cave_negative"); addJournal(this.state, "item", "在洞里的石缝中捡到一张底片，主钟前像是站着个人。", false); }
        done("受潮的旧底片", "拿手电斜着照，能看见两道叠在一起的人影。埃利亚斯兴许能洗出来。");
      }
    } else if (id === "development_bench") {
      if (!hasItem(this.state, "cave_negative") || this.state.photos.unfinished_portrait) done("三步显影台", this.state.photos.unfinished_portrait ? "相纸上已经能看清那张脸了。翻过来，背面还有两个字母。" : "三个浅盘，一把竹夹。还缺一张底片。");
      else done("三步显影台", "底片还湿着，先把它交给埃利亚斯，请他帮忙显影。");
    } else if (id === "studio_counterweight" || id === "silver_salt_wall") {
      done(landmark.label, this.state.flags.hidden_darkroom_open ? "配重升起来了。光照过来，墙上露出一圈门框。" : landmark.description);
    } else if (id === "cross_reference_desk") {
      done("交叉核验台", "桌上有两只压纸镇，中间空出一张照片的位置。把主钟和钟楼的记录连同肖像拿给弗洛伦斯。");
    } else if (id === "tool_identification_cards") {
      done("维护工具索引卡", "卡片上画着扳手柄、音叉和镜片的剖面图。把工具拿给弗洛伦斯，她会一件件帮你比对。");
    } else if (id === "return_exposure_file") {
      done("“回返曝光”档案词条", "目录上只剩一个题名。旁边铅笔写着“附旅店屋顶图”。问问弗洛伦斯，原件放在哪儿。");
    } else if (id === "brake_interface") {
      addEvidence(this.state, "brake_interface", "地下室的制动口是三角形的。牌子上签着阿瑟的名字。");
      done("紧急制动接口", "三角形的制动口，跟安装扳手柄上的缺口一样大。铜牌上写着“仅限值班维护人操作”。今天值班的是阿瑟。");
    } else if (id === "three_signal_lights") {
      const lights = [this.state.flags.conrad_routes_light, this.state.flags.arthur_stops_clock, this.state.flags.beatrice_rings_seventh];
      const labels=["灯塔 · 康拉德","主钟 · 阿瑟","第七声 · 贝娅特丽斯"];
      done("三枚信号灯", labels.map((label,i)=>label+(lights[i]?"　亮":"　灭")).join("　／　"));
    } else if (id === "witness_slot_seven") {
      if (this.state.flags.slot_seven_filled) done("第七见证位", "艾达的照片稳稳卡在第七格里。七个相框都满了。");
      else if (hasItem(this.state, "fixed_portrait")) {
        installAdaPortrait(this.state); this.audio.play("event");
        done("第七见证人归位", "照片滑入卡槽的一刻，第七盏灯由白转金。红色删除杆断电，右侧面板弹出一枚白色旋钮。 ");
      } else done("空白的第七见证位", "七个相框，最后一个空着。下边四栏分别留给姓名、住处、职务和照片。");
    } else if (id === "identity_fixing_table") {
      if (this.state.photos.fixed_portrait) done("身份定影台", "艾达的姓名、住处、职责和面孔已经在同一张相纸上完成定影。 ");
      else this.ui.openPuzzle("identity", this.state, () => { completeIdentityFixing(this.state); this.audio.play("event"); this.ui.update(this.state); this.save(false); });
    } else if (id === "ada_voice") {
      done("相纸背后的声音", this.state.photos.fixed_portrait ? "“这张能给我吗？我想把它挂回房里。”" : "红灯闪烁时，空白相纸背后传来一句不完整的话：“不要只带着我的……名字……”");
    } else if (id === "red_erase_lever") {
      if (this.state.flags.slot_seven_filled) done("失去电源的红色删除杆", "拉杆松垮垮的，背后的电线已经断开。");
      else if (surfaceProtocolReady(this.state)) this.finishEnding("surface");
      else done("红色删除杆", "它仍被三枚外部信号锁住。康拉德、阿瑟和贝娅特丽斯必须分别确认光路、停钟与第七声。 ");
    } else if (id === "white_continue_knob") {
      if (this.state.flags.slot_seven_filled) this.finishEnding("true");
      else done("面板下的圆形轮廓", "面板上有个圆印，细线从这里一直连到第七个相框。");
    } else {
      done(landmark.label || "现场记录", landmark.description || "没看出别的。");
    }
    syncWorldFlags(this.state);
  }

  openConversation(npc) {
    this.dialog=Symbol();
    this.ui.setConversationPending(false);
    this.currentConversationNpc = npc.id;
    this.state.conversationOpen = true;
    const refreshActions = () => {
      this.ui.updateConversationHeader(npc,this.state);
      this.ui.renderConversationActions(getNpcActions(npc.id,this.state),onAction);
    };
    const onAction = action => {
      if(!getNpcActions(npc.id,this.state).some(choice=>choice.id===action.id))return;
      this.ui.appendMessage("你",action.label,true);
      const result=applyNpcAction(npc.id,action.id,this.state);
      const speaker=npc.id==="ada"&&!this.state.flags.ada_name_anchored?"暗房中的身影":npc.name.split("·")[0];
      this.ui.appendMessage(speaker,result.text || "对方没有改变决定。",false);
      if(result.puzzle)this.ui.openPuzzle(result.puzzle,this.state,()=>{
        if(result.puzzle==="photo")completePhotoDevelopment(this.state);
        this.audio.play("event");
        refreshActions();
        this.ui.update(this.state);
        this.save(false);
      });
      syncWorldFlags(this.state);
      refreshActions();
      this.ui.update(this.state);
      this.save(false);
    };
    this.ui.openConversation(npc, this.state, getNpcActions(npc.id, this.state), {
      onAction,
      onSubmit: (message) => this.talkFree(npc, message, refreshActions),
      onClose: () => { this.state.conversationOpen = false; this.currentConversationNpc = null; this.save(false); },
    });
  }

  async talkFree(npc, message, refreshActions = null) {
    const session=this.state;
    const dialog=this.dialog;
    this.ui.setConversationPending(true);
    const npcState = this.state.npcs[npc.id];
    const visibleFacts = [...(npc.knowledge?.public || [])];
    if (this.state.repairs.master && npc.id === "arthur") visibleFacts.push("主钟在本轮已经修复。");
    if (this.state.repairs.chapel && npc.id === "beatrice") visibleFacts.push("礼拜堂六锤在本轮已经修复。");
    if (this.state.repairs.tide && npc.id === "conrad") visibleFacts.push("潮汐钟在本轮已经修复。");
    if (npc.id === 'dorothea' && this.state.evidence.ledger_gap) visibleFacts.push('玩家本轮亲眼看过旅店登记簿缺失的第七行。');
    if (npc.id === 'dorothea' && hasItem(this.state, 'room7_tag')) visibleFacts.push('玩家本轮带着七号房铜钥匙牌。');
    if (npc.id === 'dorothea' && this.state.flags.room7_key_verified) visibleFacts.push('多萝西娅本轮已核验铜牌，并把无编号钥匙交给玩家。');
    if (npc.id === 'dorothea') {
      visibleFacts.push('旅店里没有无编号的门：二楼一号至六号之后，六号与八号之间只有一段没有门的空墙。');
      visibleFacts.push('多萝西娅不知道无编号钥匙如今能打开哪里；不得猜测旅店里另有一扇门，也不得命名任何尚未证实的钥匙用途、地点或门。');
    }
    if (npc.id === 'arthur' && this.state.evidence.master_ar_record) visibleFacts.push('修复后的主钟留下 A.R. 签署的七次连续击发记录。');
    if (npc.id === 'arthur' && this.state.evidence.brake_interface) visibleFacts.push('玩家本轮检查过地下室紧急制动接口。');
    if (npc.id === 'arthur' && this.state.flags.arthur_stops_clock) visibleFacts.push('阿瑟本轮已经核验接口与扳手，并承诺亲手停钟。');
    if (npc.id === 'beatrice' && this.state.evidence.chapel_ar_log) visibleFacts.push('礼拜堂安装记录由 A.R. 签署，并记录独立第七锤。');
    if (npc.id === 'beatrice' && this.state.flags.beatrice_rings_seventh) visibleFacts.push('贝娅特丽斯本轮已经核验证据，并承诺亲手完成第七声。');
    if (npc.id === 'conrad' && this.state.flags.low_tide) visibleFacts.push('现在正处于 SUNDAY 02:00–03:00 的最低潮窗口。');
    if (npc.id === 'conrad' && this.state.flags.lens_identified) visibleFacts.push('档案员已把玩家带来的双槽镜鉴定为灯塔备用镜。');
    if (npc.id === 'conrad' && hasItem(this.state, 'flashlight')) visibleFacts.push('康拉德本轮已经把防水手电交给玩家。');
    if (npc.id === 'conrad' && this.state.flags.light_route_inn_studio) visibleFacts.push('康拉德本轮已经建立通往照相馆西墙的备用光路。');
    if (npc.id === 'elias' && hasItem(this.state, 'cave_negative')) visibleFacts.push('玩家本轮带来了退潮洞穴中的受潮底片。');
    if (npc.id === 'elias' && this.state.photos.unfinished_portrait) visibleFacts.push('底片已按重影、反差、湖面反射三步显影成未完成肖像。');
    if (npc.id === 'florence') {
      if (this.state.evidence.master_ar_record) visibleFacts.push('玩家本轮带有主钟 A.R. 记录。');
      if (this.state.evidence.chapel_ar_log) visibleFacts.push('玩家本轮带有礼拜堂 A.R. 安装记录。');
      if (this.state.photos.unfinished_portrait) visibleFacts.push('玩家本轮带有已显影但身份未固定的肖像。');
      if (this.state.flags.ar_records_compared) visibleFacts.push('弗洛伦斯本轮已核验两份 A.R. 原件；它们仍缺影像证据才能补全姓名。');
      if (this.state.knowledge.ada_identity) visibleFacts.push('档案交叉核验已经恢复 Ada Rowan 的姓名与中央校准员职责。');
    }
    if (npc.id === 'ada') {
      const anchorNames = [
        ['ada_name_anchored', '姓名'],
        ['ada_residence_anchored', '住处'],
        ['ada_duty_anchored', '职责'],
        ['ada_face_anchored', '面孔'],
      ];
      visibleFacts.push(`当前已经共同核验的身份锚点：${anchorNames.filter(([flag]) => this.state.flags[flag]).map(([, label]) => label).join('、') || '无'}。`);
      if (this.state.flags.ada_name_anchored) {
        visibleFacts.push('两份独立 A.R. 记录与残缺肖像已经共同确认她的姓名是 Ada Rowan。');
      } else if (this.state.knowledge.ada_identity) {
        visibleFacts.push('玩家持有档案恢复的姓名结论和两份 A.R. 记录，但尚未当面与当前潜影共同核验；她不能据此自报姓名。');
      }
    }
    const safeDialogue = (this.state.npcNotes[npc.id] || [])
      .filter((entry) => isSupportedNpcHistory(npc.id, entry))
      .slice(-8);
    const candidatePlotActions = getNpcActions(npc.id, this.state)
      .filter((action) => FREE_DIALOGUE_PLOT_ACTIONS.has(action.id))
      .map((action) => ({
        ...action,
        instruction: "该动作的固定剧本条件与本轮对话触发均已满足；立即执行。",
      }));
    const triggeredPlotAction = inferFreeDialogueAction(
      npc.id,
      message,
      safeDialogue,
      candidatePlotActions,
    );
    const plotActions = candidatePlotActions
      .filter((action) => action.id === triggeredPlotAction);
    const adaNameUnknown = npc.id === 'ada' && !this.state.flags.ada_name_anchored;
    const adaDutyUnknown = npc.id === 'ada' && !this.state.flags.ada_duty_anchored;
    // Only give the current speaker cues they have already witnessed.
    // publicNpcProfile does not forward these UI-only bits to the model.
    const {flags:f,evidence:e,photos,knowledge}=this.state;
    const safeNpc = {
      localCues:({
        ada:{name:f.ada_name_anchored,room:f.ada_residence_anchored,face:f.ada_face_anchored,duty:f.ada_duty_anchored},
        dorothea:{ledger:e.ledger_gap,key:f.room7_key_verified},
        arthur:{stopped:f.arthur_stops_clock},beatrice:{bell:f.beatrice_rings_seventh},
        conrad:{square:f.light_route_chapel_square,studio:f.light_route_inn_studio},
        elias:{photo:photos.unfinished_portrait,raised:f.counterweight_raised},
        florence:{identity:f.ar_records_compared&&knowledge.ada_identity}
      })[npc.id],
      id: adaDutyUnknown ? 'hidden_figure' : npc.id,
      name: adaNameUnknown ? '暗房中的潜影' : npc.name,
      role: adaNameUnknown
        ? '身份尚未固定的人形潜影'
        : adaDutyUnknown
          ? '身份仍在恢复的暗房潜影'
          : npc.role,
      goal: adaDutyUnknown
        ? '弄清自己缺失的姓名、住处、职责和面孔，并让外部证据逐项固定这些记忆'
        : npc.goal,
      traits: npc.traits,
      voice: npc.voice,
      concern: adaDutyUnknown
        ? '害怕所有人最终接受一个从未有过她的世界，但无法说明自己为何被删除'
        : npc.concern,
      knowledge: {
        public: visibleFacts,
        residual: [...(npc.knowledge?.suggestive || [])],
      },
      allowedActions: [{
        id: "continue_conversation",
        label: "只继续对话，不改变世界状态",
        instruction: "仅在本轮没有执行交付、核验、承诺或机关操作时选择。",
      }, ...plotActions],
    };
    const safeNpcState = {
      ...npcState,
      activity: adaDutyUnknown ? '试图辨认残缺记忆' : npcState.activity,
      memories: (npcState.memories || [])
        .filter((entry) => isSupportedNpcHistory(npc.id, entry))
        .slice(0, 8),
    };
    const safeWorld = {
      day: this.state.dayLabel,
      minute: this.state.minute,
      loop: this.state.loopCount + 1,
      story_context: { public: this.content.storyContext.publicFacts },
      repairs: { ...this.state.repairs },
      flags: {},
      recent_dialogue: safeDialogue,
    };
    try {
      this.ui.setConversationProvider("");
      const result = await this.ai.talk(safeNpc, safeNpcState, safeWorld, message, "custom");
      if (session!==this.state||dialog!==this.dialog||this.currentConversationNpc!==npc.id)return;
      const inferredAction = triggeredPlotAction;
      const resolvedAction = getNpcActions(npc.id,this.state).some(a=>a.id===inferredAction)?inferredAction:"continue_conversation";
      let finalReply = String(result.reply||"").replace(/。{2,}/g,"。");
      let appliedAction = null;
      if (resolvedAction !== "continue_conversation") {
        appliedAction = applyNpcAction(npc.id, resolvedAction, this.state);
        if (!appliedAction?.text) throw new Error("plot_action_rejected");
        finalReply = appliedAction.text;
        if (appliedAction.puzzle) this.ui.openPuzzle(appliedAction.puzzle, this.state, () => {
          if (appliedAction.puzzle === "photo") completePhotoDevelopment(this.state);
          refreshActions?.();
          this.audio.play("event");
          this.ui.update(this.state);
          this.save(false);
        });
        syncWorldFlags(this.state);
        refreshActions?.();
        this.ui.update(this.state);
      }
      if (!appliedAction) {
        finalReply = authoredFreeDialogueReply(
          npc.id,
          this.state,
          message,
          safeWorld.recent_dialogue,
        ) || finalReply;
      }
      this.ui.appendMessage(npc.id==="ada"&&!this.state.flags.ada_name_anchored?"暗房中的身影":npc.name.split("·")[0], finalReply, false);
      npcState.memories.unshift({
        text: appliedAction ? `本轮已经执行 ${resolvedAction}：${finalReply}` : result.memory,
        importance: 1,
        loop: this.state.loopCount + 1,
      });
      npcState.memories = npcState.memories.slice(0, 8);
      this.state.npcNotes[npc.id] = this.state.npcNotes[npc.id] || [];
      this.state.npcNotes[npc.id].push({
        loop: this.state.loopCount + 1,
        player: message,
        reply: finalReply,
        action: resolvedAction,
      });
      this.state.npcNotes[npc.id] = this.state.npcNotes[npc.id].slice(-16);
    } catch {
      if(session!==this.state||dialog!==this.dialog||this.currentConversationNpc!==npc.id)return;
      this.ui.appendMessage(npc.id==="ada"&&!this.state.flags.ada_name_anchored?"暗房中的身影":npc.name.split("·")[0], "抱歉，刚才那句没听清。", false);
      this.ui.setConversationProvider("刚才没能接上，稍后可以再问一次。");
    } finally {
      if(session===this.state&&dialog===this.dialog){this.ui.setConversationPending(false);this.save(false);}
    }
  }

  handleWorldEvents(events) {
    if (events?.some((event) => event.type === 'reset-warning')) this.audio.play('reset');
    if (!events?.length || !this.state) return;
    if (events.some((event) => event.type === "reset-warning") && !this.state.cinematic) {
      this.state.cinematic = "reset";
      this.currentConversationNpc=null;
      for(const m of document.querySelectorAll(".modal-layer:not(.hidden)"))this.ui.closeModal(m.id,false);
      this.keys.clear();
      addJournal(this.state, "loop", "05:55，湖面出现一条逆向升起的白线。镇民停住，影子全部转向湖心。");
      this.save(false);
      this.ui.playReset(this.state.loopCount, () => {
        this.state = resetLoop(this.state, this.content);
        this.state.cinematic = null;
        this.ui.update(this.state);
        this.ui.showBanner(this.scene);
        this.save(false);
      });
    }
  }

  finishEnding(id) {
    this.state.endingId = id;
    addJournal(this.state, "ending", id === "true" ? "七个人都在码头。表走到了星期日六点零一分。" : "星期日，码头上只有六个人。没人记得艾达。");
    try {
    const endings = JSON.parse(localStorage.getItem("time-echo-endings") || "[]");
    endings.push({ id, stamp: new Date().toISOString(), loops: this.state.loopCount + 1 });
    localStorage.setItem("time-echo-endings", JSON.stringify(endings.slice(-12)));
    } catch {}
    this.audio.play("ending");
    this.save(false);
    this.ui.showEnding(id);
  }

  save(notify = false) {
    if (!this.state||this.state.cinematic==="prologue") return false;
    try {
      localStorage.setItem(this.saveKey, JSON.stringify(this.state));
      if (notify) { this.audio.play("save"); this.ui.notify("已保存。下次可以从这里接着走。"); }
      return true;
    } catch (error) {
      if (notify) this.ui.notify(`保存失败：${error.message}`);
    }
  }

}

// Keep Shift independent of focus changes and modal openings.
window.__timeEchoShift = false;
document.addEventListener("keydown", (event) => { if (event.key === "Shift") window.__timeEchoShift = true; });
document.addEventListener("keyup", (event) => { if (event.key === "Shift") window.__timeEchoShift = false; });
window.addEventListener("blur", () => { window.__timeEchoShift = false; });

export default Game;
