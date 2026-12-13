import {drawMap} from './pixel/map.js';
import { portrait } from "./pixel/actors.js";
import { titleScene, icon } from "./pixel/title.js";
import { escapeHtml, formatTime } from "./utils.js";
import { describeMissingIdentityAnchors, repairCount, scenePausesTime } from "./simulation.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function itemName(content, id) {
  return content.items.find((item) => item.id === id)?.name || id;
}

function evidenceName(content, id) {
  return content.evidence.find((item) => item.id === id)?.name || id;
}

export class GameUI {
  constructor(content) {
    this.content = content;
    this.modalCloseCallbacks = new Map();
    this.titleAnimation = null;
    this.puzzleKeyHandler = null;
    this.lastBannerPlace = null;
    this.bannerTimer = null;
    this.onPrologueDone = null;
    this.effects=true;
    this.bindStaticUi();
  }

  bindStaticUi() {
    $$('[data-close]').forEach((button) => button.addEventListener("click", () => this.closeModal(button.dataset.close)));
    $$(".journal-tab").forEach((button) => button.addEventListener("click", () => {
      if(button.dataset.tab==='map'&&this.journalState)drawMap(this.content,this.journalState);
      $$(".journal-tab").forEach((item) => item.classList.toggle("active", item === button));
      $$(".journal-pane").forEach((pane) => pane.classList.toggle("active", pane.id === `tab-${button.dataset.tab}`));
    }));
  }

  bindGameActions(actions) {
    $("#new-game-button").addEventListener("click", actions.newGame);
    $("#continue-button").addEventListener("click", actions.continueGame);
    $("#archive-button").addEventListener("click", actions.openArchive);
    $("#journal-button").addEventListener("click", actions.openJournal);
    $("#title-audio").addEventListener("click",actions.toggleSound);
    $("#audio-mode").addEventListener("click",actions.toggleSound);
    $("#save-button").addEventListener("click", actions.save);
    $("#help-button").addEventListener("click", () => this.openModal("help-modal"));
    $("#ending-restart").addEventListener("click", actions.restartAfterEnding);
    $$("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
    this.bindTitleKeyboard();
  }

  bindTitleKeyboard() {
    const menu = () => $$(".title-actions .menu-button:not(.hidden)");
    let index = 0;
    const refresh = () => menu().forEach((button, buttonIndex) => button.classList.toggle("selected", buttonIndex === index));
    document.addEventListener("keydown", (event) => {
      if ($("#title-screen").classList.contains("hidden")|| this.hasBlockingModal()) return;
      const buttons = menu();
      if (!buttons.length) return;
      if (["ArrowDown", "s", "S"].includes(event.key)) {
        event.preventDefault();
        index = (index + 1) % buttons.length;
        refresh();
      } else if (["ArrowUp", "w", "W"].includes(event.key)) {
        event.preventDefault();
        index = (index - 1 + buttons.length) % buttons.length;
        refresh();
      } else if (event.key === "Enter") {
        event.preventDefault();
        buttons[index]?.click();
      }
    });
    $$(".title-actions .menu-button").forEach(b=>b.addEventListener("pointerenter",()=>{
      if(menu().includes(b)){index=menu().indexOf(b);refresh();}
    }));
    this.resetSelection=()=>{index=0;refresh();};
    refresh();
  }

  finishLoading(hasSave) {
    $("#loading-screen").classList.add("hidden");
    $("#title-screen").classList.remove("hidden");
    $("#continue-button").classList.toggle("hidden", !hasSave);
    this.resetSelection();
    this.startTitleScene();
  }

  showTitle(hasSave = false) {
    $("#game-shell").classList.add("hidden");
    $("#title-screen").classList.remove("hidden");
    $("#continue-button").classList.toggle("hidden", !hasSave);
    this.resetSelection();
    this.startTitleScene();
  }

  showGame() {
    this.lastBannerPlace=null;
    this.setInteraction(null);
    $("#title-screen").classList.add("hidden");
    $("#game-shell").classList.remove("hidden");
    if (this.titleAnimation) cancelAnimationFrame(this.titleAnimation);
    this.titleAnimation = null;
    $("#game-canvas").focus();
  }

  startTitleScene() {
    if (!this.titleAnimation) titleScene(this);
  }

  openPrologue(onDone) {
    this.onPrologueDone = onDone;
    portrait($("#employer"),{id:"mara"});
    this.openModal("prologue-modal");
    const text = $("#prologue-text");
    const actions = $("#prologue-actions");
    const renderStep = (step,reply) => {
      actions.replaceChildren();
      if (step === 0) {
        text.textContent = "还好你没走。湖镇刚打来电话，广场的钟坏了。我还没挂，那头又说，礼拜堂和港口的也得修。";
        this.addChoice(actions, "三座钟，一起坏的？", () => renderStep(1,"我也这么问。接电话的人愣了半天，叫我派人去看看。"));
        this.addChoice(actions, "我一个人去？", () => renderStep(1,"阿瑟会帮你。他管广场那座大钟，机芯拆过好几回了。"));
      } else if (step === 1) {
        text.textContent = reply+"今晚住湖畔旅店，明早六点开工。三张单子都送到你房里。";
        this.addChoice(actions, "回来的船订了吗？", () => renderStep(2,"星期天早上六点，头一班。"));
        this.addChoice(actions, "我得再带把大扳手。", () => renderStep(2,"省点力气吧，旅店柜台就有一把。回程的船是星期天早上六点。"));
      } else {
        text.textContent = reply+"船票夹在你手记里了。记得对表，别误了船。";
        this.addChoice(actions, "收好工具，去湖镇", () => {
          this.closeModal("prologue-modal", false);
          this.onPrologueDone?.();
        });
      }
    };
    renderStep(0);
  }

  addChoice(container, label, callback) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", callback);
    container.append(button);
  }

  openModal(id, onClose = null) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove("hidden");
    if (onClose) this.modalCloseCallbacks.set(id, onClose);
  }

  closeModal(id, notify = true) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add("hidden");
    if (id === "puzzle-modal" && this.puzzleKeyHandler) {
      document.removeEventListener("keydown", this.puzzleKeyHandler);
      this.puzzleKeyHandler = null;
    }
    const callback = this.modalCloseCallbacks.get(id);
    this.modalCloseCallbacks.delete(id);
    if (notify) callback?.();
    $("#game-canvas")?.focus();
  }

  hasBlockingModal() {
    return $$(".modal-layer:not(.hidden), .ending-layer:not(.hidden), .reset-cinematic:not(.hidden)").length > 0;
  }

  update(state) {
    $("#day-label").textContent = state.dayLabel === "SATURDAY" ? "星期六" : "星期日";
    $(".sun").classList.toggle("moon",state.minute>=1110 || state.minute<355);
    $("#time-label").textContent = formatTime(state.minute);
    $("#loop-label").textContent = `LOOP ${String(state.loopCount + 1).padStart(2, "0")}`;
    const scene = this.content.regions.concat(this.content.places).find((item) => item.id === state.placeId) || this.content.regions[0];
    $("#location-label").textContent = scene?.name || "湖镇";

    $("#pause-ribbon").classList.toggle("hidden", !scenePausesTime(state));
    if ($("#journal-modal").classList.contains("hidden")) return;
    const progress = Math.max(0, Math.min(100, state.loopElapsed / 1440 * 100));
    $("#time-thread-fill").style.width = `${progress}%`;
  }

  renderRepairs(state) {
    const repairs = [
      ["master", "主钟", "广场维修舱 · 三枚齿轮"],
      ["chapel", "六声礼钟", "礼拜堂 · 缺失擒纵销"],
      ["tide", "潮汐钟", "港口 · 三根系船柱"],
    ];
    $("#repair-list").innerHTML = repairs.map(([id, name, note]) => `<div class="repair-card ${state.repairs[id] ? "done" : ""}"><i></i><div><strong>${name}</strong><span>${state.repairs[id] ? "维修完成" : note}</span></div></div>`).join("");
  }

  renderEvidence(state) {
    const knownEvidence = this.content.evidence.filter((entry) => state.knowledge[entry.id]);
    const inventory = Object.keys(state.inventory).filter((id) => state.inventory[id] > 0);
    const evidenceHtml = knownEvidence.map((entry) => `<div class="evidence-card ${state.evidence[entry.id] ? "" : "faint"}"><strong>${escapeHtml(entry.name)}</strong><span>${state.evidence[entry.id] ? "今天找到的" : "旧手记"}<br>${escapeHtml(entry.text)}</span></div>`);
    const itemHtml = inventory.map((id) => `<div class="evidence-card"><strong>${escapeHtml(itemName(this.content, id))}</strong><span>随身带着</span></div>`);
    $("#evidence-list").innerHTML = [...evidenceHtml, ...itemHtml].join("") || '<div class="evidence-card faint"><strong>空白页</strong><span>还没记下什么。</span></div>';
  }

  renderPeople(state) {
    const visible = this.content.npcs.filter((npc) => npc.id !== 'ada' || state.knowledge.ada_identity);
    $('#people-list').innerHTML = visible.map((npc) => {
      const place = this.content.places.concat(this.content.regions).find((item) => item.id === npc.placeId)?.name || '湖镇';
      return `<div class='person-card'><div class="portrait" data-profile='${npc.id}' aria-hidden="true"></div><div><strong>${escapeHtml(npc.name)}</strong><span>${escapeHtml(npc.role)}<br>${escapeHtml(place)}</span></div></div>`;
    }).join('');
    $$("[data-profile]").forEach(node=>portrait(node,{id:node.dataset.profile}));
  }

  renderNextClue(state) {
    const f=state.flags,e=state.evidence,k=state.knowledge,i=state.inventory;
    let clue="委托单在书桌上。出门前去楼下问问旅店主人。";
    if(f.repair_orders_read||repairCount(state)>0){
      if(!state.repairs.master)clue="广场的主钟停了。阿瑟在塔里的维修舱。";
      else if(!e.master_ar_record)clue="主钟又走了。去看看旁边的记录滚筒。";
      else if(!state.repairs.chapel)clue="礼拜堂少了一声钟响。先去检查第四枚钟锤。";
      else if(!e.chapel_ar_log)clue="礼拜堂楼上有本安装记录。签名也许跟主钟上的一样。";
      else if(!state.repairs.tide)clue="去港口看看三根系船柱。水退下去时会留一道印。";
    }
    if(repairCount(state)===3&&!e.brake_interface)clue="三座钟都走了。主钟舱里的楼梯通向地下室。";
    if(e.brake_interface){
      if(!i.flashlight)clue="港口东边的洞口只在凌晨两点到三点露出来。找康拉德借支手电。";
      else if(!i.cave_negative)clue="凌晨两点到三点，带手电去灯塔脚下看看。";
      else clue="底片受了潮。带去银盐巷，交给埃利亚斯。";
    }
    if(state.photos.unfinished_portrait&&!k.ada_identity)clue="带上肖像，去档案馆比对主钟和礼拜堂的两份 A.R. 签名。";
    if(k.ada_identity&&!f.hidden_darkroom_open)clue="照相馆西墙有道暗门。得升起配重，把灯光引过去，再找旅店主人拿钥匙。";
    if(f.hidden_darkroom_open&&k.ada_identity&&!state.photos.fixed_portrait)clue="把签名、钥匙和肖像给暗房里的人看。等她想起来，再去定影。";
    if(state.photos.fixed_portrait&&!f.slot_seven_filled)clue="带着定好的照片回到主钟地下室。第七个相框还空着。";
    if(f.slot_seven_filled)clue="红杆没电了，右边的面板下弹出了一枚白色旋钮。";
    $("#next-clue").textContent = clue;
  }

  showBanner(scene) {
    if (!scene || scene.id === this.lastBannerPlace) return;
    this.lastBannerPlace = scene.id;
    clearTimeout(this.bannerTimer);
    $("#region-name").textContent = scene.name;
    $("#region-subtitle").textContent=({
      'player-room':'书桌上放着三张维修单。','inn-lobby':'柜台边搁着一串钥匙。','inn-upstairs':'一、二、三、四、五、六……八。',
      'clock-cabin':'主钟塔内','clock-basement':'墙上一排相框。','inn-yard':'湖畔旅店外',
      'chapel-hill':'石阶尽头是礼拜堂。','chapel-interior':'六枚钟锤，一根长绳。','chapel-belfry':'绳子一直垂到楼下。',
      'photo-lane':'街角挂着照相馆的招牌。','photo-studio':'柜台上晾着新洗的照片。','hidden-darkroom':'红灯下，秒针停了。',
      'archive-lane':'坡顶是镇档案馆。','archive-room':'满屋都是旧纸的气味。','low-tide-cave':'石缝里还在往下滴水。',
      'harbor-control':'从窗子里能看见灯塔。',harbor:'湖水拍着系船柱。',town:'广场中央，主钟塔下。'
    })[scene.id]||"";
    $("#region-banner").classList.remove("hidden");
    this.bannerTimer = setTimeout(() => $("#region-banner").classList.add("hidden"), 2600);
  }

  setInteraction(target) {
    const hint = $("#interaction-hint");
    if (!target) {
      hint.classList.add("hidden");
      return;
    }
    $("#interaction-text").textContent = target.label;
    $("#cycle-target").classList.toggle("hidden", !(target.count>1));
    hint.classList.remove("hidden");
  }

  fade(active) { $("#fade-layer").classList.toggle("active", active); }

  inspect(title, text, extra = "") {
    $("#inspect-title").textContent = title;
    $("#inspect-text").textContent = text;
    $("#inspect-extra").innerHTML = extra;
    this.openModal("inspect-modal");
  }

  openConversation(npc, state, actions, handlers) {
    const unknown=npc.id==='ada' && !state.flags.ada_name_anchored;
    this.updateConversationHeader(npc,state);
    $("#conversation-state").textContent=scenePausesTime(state)?"时间静止":"时钟　× ¼";
    portrait($("#conversation-portrait"), npc);
    $("#conversation-history").innerHTML = `<div class="message"><small>${escapeHtml(unknown?"？":npc.name.split("·")[0])}</small>${escapeHtml(this.greetingFor(npc.id, state))}</div>`;
    this.renderConversationActions(actions, handlers.onAction);
    $("#conversation-provider").textContent = "";
    const form = $("#conversation-form");
    const input = $("#conversation-input");
    input.value="";
    form.onsubmit = (event) => {
      event.preventDefault();
      const message = input.value.trim();
      if (!message) return;
      input.value = "";
      this.appendMessage("你", message, true);
      handlers.onSubmit(message);
    };
    this.openModal("conversation-modal", handlers.onClose);
    setTimeout(() => input.focus(), 50);
  }

  updateConversationHeader(npc,state){
    const concealed=npc.id==='ada';
    $("#conversation-name").textContent = concealed&&!state.flags.ada_name_anchored ? '暗房中的身影' : npc.name;
    $("#conversation-role").textContent = concealed&&!state.flags.ada_duty_anchored ? '第二暗房' : npc.role;
  }

  greetingFor(id, state) {
    const {flags:f,repairs:r,inventory:i,evidence:e,photos:p}=state;
    const lines = {
      arthur: f.arthur_stops_clock?"别上弦。我刚把制动扣上。":r.master?"听，走得挺匀。你也听见那一下空响了？":"扳手先放下。你从这边看，三条红线有一条朝上的吗？",
      beatrice: f.beatrice_rings_seventh?"我守着绳子。到时候，最后一声我来敲。":r.chapel?"一、二、三、四……这回第四声也有了。":"劳驾，替我数一遍。刚才那一轮，你听见几声？",
      conrad: f.low_tide?"水下去了。看见灯塔底下那道口子没？":r.tide?"这下盘子跟水线总算对上了。":"站稳了。你瞧那三根桩子，水都退到哪儿了，指针还在往上涨。",
      dorothea: f.room7_key_verified?"那把钥匙收好了？别跟八号房的串在一起。":e.ledger_gap?"别翻了，那页纸再扯就断了。":state.minute<660&&state.minute>=360?"八号房的客人吧？面包在炉边。拿一块，修钟可得爬不少楼。":"八号房的钥匙带着吧？回来得晚就自己上楼。",
      elias: p.unfinished_portrait?"相纸还没干，捏住边角。":i.cave_negative?"哎，别在亮处拆。把底片给我。":"小心头顶。这儿到处都挂着没干的照片。",
      florence: f.ar_records_compared?"又找到什么了？放这儿，别压着那两张签名。":"借阅簿在左手边。要是查旧型号，东西放我这儿就好。",
      ada: p.fixed_portrait?"别收起来。我想再看一会儿。":f.ada_name_anchored?"再叫我一声，好吗？":"你刚才……是在叫我吗？",
    };
    return lines[id] || "有什么事吗？";
  }

  renderConversationActions(actions, onAction) {
    const container = $("#conversation-actions");
    container.innerHTML = "";
    actions.forEach((action) => this.addChoice(container, action.label, () => onAction(action)));
  }

  appendMessage(speaker, text, player = false) {
    const history = $("#conversation-history");
    const element = document.createElement("div");
    element.className = `message${player ? " player" : ""}`;
    element.innerHTML = `<small>${escapeHtml(speaker)}</small>${escapeHtml(text)}`;
    history.append(element);
    history.scrollTop = history.scrollHeight;
  }

  setConversationPending(pending) {
    const input = $("#conversation-input");
    const button = $("#conversation-form button");
    input.disabled = pending;
    button.disabled = pending;
    button.textContent = pending ? "…" : "发送";
  }

  setConversationProvider(text) { $("#conversation-provider").textContent = text; }

  openPuzzle(type, state, onComplete) {
    const title = $("#puzzle-title");
    const instruction = $("#puzzle-instruction");
    const board = $("#puzzle-board");
    const feedback = $("#puzzle-feedback");
    board.innerHTML = "";
    feedback.textContent = "";
    const generation=this.puzzleGeneration=(this.puzzleGeneration||0)+1;
    let solved=false;
    const complete = () => {
      if(solved || generation!==this.puzzleGeneration || $("#puzzle-modal").classList.contains("hidden")) return;
      solved=true;
      feedback.textContent = {master:"咔哒。秒针走了。",chapel:"第四声接上了。",tide:"浮标和水线对上了。",photo:"水面下显出两个字母，写的是“A.R.”。",identity:"这回，相纸上的人没有褪去。"}[type];
      onComplete?.();
      setTimeout(() => { if(this.puzzleGeneration===generation)this.closeModal("puzzle-modal"); }, 650);
    };
    if (type === "master") {
      $("#puzzle-kicker").textContent = "MASTER CLOCK / GEAR TRAIN";
      title.textContent = "让三道红线一起朝上";
      instruction.textContent = "拖动或选中齿轮后交换槽位，用 Q / E 或下方按钮旋转。齿轮需匹配槽径，红色刻线全部朝上。";
      const gears = ["small", "large", "medium"];
      const rotations = [1, 2, 3];
      let selected = 0;
      let dragging = null;
      const labels = { small: "小", medium: "中", large: "大" };
      const render = () => {
        board.innerHTML = `<div class="gear-grid">${gears.map((gear, index) => `<div class="gear-slot ${selected === index ? "selected" : ""}" data-index="${index}"><div class="gear ${gear}" draggable="true" style="transform:rotate(${rotations[index] * 90}deg)" data-index="${index}"><i></i></div><small>${["中","大","小"][index]}号槽 · ${labels[gear]}齿轮</small></div>`).join("")}</div><div class="gear-tools"><button id="ccw">左转 Q</button><button id="swap">交换槽位</button><button id="cw">右转 E</button></div><button class="puzzle-submit" id="test-master">试运行</button>`;
        $("#ccw").onclick=()=>{rotations[selected]=(rotations[selected]+3)%4;render();};
        $("#cw").onclick=()=>{rotations[selected]=(rotations[selected]+1)%4;render();};
        $("#swap").onclick=()=>{dragging=selected;feedback.textContent="选择另一个槽位完成交换。";};
        $$(".gear-slot").forEach((slot) => {
          slot.addEventListener("click", () => {
            const other=Number(slot.dataset.index);
            if(dragging!==null){
              [gears[dragging],gears[other]]=[gears[other],gears[dragging]];
              [rotations[dragging],rotations[other]]=[rotations[other],rotations[dragging]];
              dragging=null; feedback.textContent="";
            }
            selected=other;render();
          });
          slot.addEventListener("dragover", (event) => event.preventDefault());
          slot.addEventListener("drop", () => {
            const target = Number(slot.dataset.index);
            if (dragging === null || target === dragging) return;
            [gears[dragging], gears[target]] = [gears[target], gears[dragging]];
            [rotations[dragging], rotations[target]] = [rotations[target], rotations[dragging]];
            selected = target; dragging = null; render();
          });
        });
        $$(".gear").forEach((gear) => gear.addEventListener("dragstart", () => { dragging = Number(gear.dataset.index); }));
        $("#test-master").addEventListener("click", () => {
          if (gears.join(",") === "medium,large,small" && rotations.every((value) => value % 4 === 0)) complete();
          else feedback.textContent = "齿轮能转，但红线没有同时经过上方的基准刻痕。";
        });
      };
      this.puzzleKeyHandler = (event) => {
        if ($("#puzzle-modal").classList.contains("hidden") || !["q", "Q", "e", "E"].includes(event.key)) return;
        event.preventDefault();
        rotations[selected] = (rotations[selected] + (event.key.toLowerCase() === "q" ? 3 : 1)) % 4;
        render();
      };
      document.addEventListener("keydown", this.puzzleKeyHandler);
      render();
    } else if (type === "chapel") {
      $("#puzzle-kicker").textContent = "CHAPEL / SIX-HAMMER ESCAPEMENT";
      title.textContent = "找回缺失的第四拍";
      instruction.textContent = "第四枚钟锤下有个空槽。装回擒纵销，拉绳试一次。";
      const hasPin = Boolean(state.inventory.chapel_pin);
      board.innerHTML = `<div class="sequence-grid">${[1,2,3,4,5,6].map((n) => `<button disabled>${n === 4 ? "空槽" : `第 ${n} 锤`}</button>`).join("")}</div><button class="puzzle-submit" id="install-pin">${hasPin ? "安装擒纵销并拉绳" : "缺少擒纵销"}</button>`;
      $("#install-pin").disabled = !hasPin;
      $("#install-pin").addEventListener("click", complete);
      if (!hasPin) feedback.textContent = "长椅下面似乎有一件黄铜小零件。";
    } else if (type === "tide") {
      $("#puzzle-kicker").textContent = "HARBOR / TIDE CLOCK";
      title.textContent = "对准三道水线";
      instruction.textContent = "港外三根系船柱的新水线依次是低、中、高。点击三枚刻度环切换读数。";
      const values = [2, 0, 1];
      const labels = ["低", "中", "高"];
      const render = () => {
        board.innerHTML = `<div class="tide-grid">${values.map((value, index) => `<button class="dial-button" data-index="${index}">第 ${index + 1} 环<strong>${labels[value]}</strong></button>`).join("")}</div><button class="puzzle-submit" id="test-tide">对照三根系船柱</button>`;
        $$(".dial-button").forEach((button) => button.addEventListener("click", () => { const i = Number(button.dataset.index); values[i] = (values[i] + 1) % 3; render(); }));
        $("#test-tide").addEventListener("click", () => {
          if (values.join(",") === "0,1,2") complete();
          else feedback.textContent = "测试浮标撞上了错误的水位限位。回到港外重新读三条水线。";
        });
      };
      render();
    } else if (type === "photo") {
      $("#puzzle-kicker").textContent = "SILVER-SALT DEVELOPMENT";
      title.textContent = "冲洗受潮的底片";
      instruction.textContent = "埃利亚斯把药水分成三盘。先查重影，再拉开反差，最后校正湖面的反光。";
      const correct = ["重影检查", "反差拉伸", "反射校正"];
      const available = ["反射校正", "重影检查", "反差拉伸"];
      const chosen = [];
      const render = () => {
        board.innerHTML = `<div class="sequence-grid">${available.map((label) => `<button data-label="${label}" class="${chosen.includes(label) ? "done" : ""}">${label}</button>`).join("")}</div><p>当前顺序：${chosen.join(" → ") || "尚未开始"}</p>`;
        $$(".sequence-grid button").forEach((button) => button.addEventListener("click", () => {
          const label = button.dataset.label;
          if (chosen.includes(label)) return;
          if (label !== correct[chosen.length]) {
            chosen.splice(0);
            feedback.textContent = "“等一下，顺序反了。换张试片再来。”";
          } else {
            chosen.push(label);
            feedback.textContent = chosen.length < 3 ? "这一层影像稳定了。" : "湖面的反光下，露出一张脸和两个字母。";
            if (chosen.length === 3) { render(); setTimeout(complete, 350); return; }
          }
          render();
        }));
      };
      render();
    } else if (type === "identity") {
      $("#puzzle-kicker").textContent = "RETURN EXPOSURE / IDENTITY FIXING";
      title.textContent = "给肖像定影";
      instruction.textContent = "跟她一起看过签名、钥匙和照片，再把相纸放进药水里。";
      const missing = describeMissingIdentityAnchors(state);
      const all = ["姓名", "住处", "职责", "面孔"];
      board.innerHTML = `<div class="sequence-grid">${all.map((label) => `<button disabled class="${missing.some((item) => item.startsWith(label)) ? "" : "done"}">${label}<br>${missing.some((item) => item.startsWith(label)) ? "未固定" : "已固定"}</button>`).join("")}</div><button class="puzzle-submit" id="fix-identity">完成定影</button>`;
      $("#fix-identity").disabled = missing.length > 0;
      $("#fix-identity").addEventListener("click", complete);
      feedback.textContent = missing.length ? missing.join("　/　") : "她在相纸背面签下了自己的全名。";
    }
    this.openModal("puzzle-modal");
  }

  renderJournal(state,tab="orders") {
    portrait($("#mechanic"),null);
    this.journalState=state;
    $("#journal-full").innerHTML = [...state.journal].reverse().map((entry) => `<article class="journal-entry"><time>${escapeHtml(entry.stamp)}<br>LOOP ${String(entry.loop).padStart(2, "0")}</time><p>${escapeHtml(entry.text)}</p></article>`).join("") || "还没有留下记录。";
    this.openModal("journal-modal");
    this.renderRepairs(state);
    this.renderEvidence(state);
    this.renderPeople(state);
    this.renderNextClue(state);
    this.update(state);
    $('[data-tab="'+tab+'"]').click();
  }

  renderArchive(savedState) {
    let endings=[];
    try { endings=JSON.parse(localStorage.getItem("time-echo-endings") || "[]"); } catch {}
    const loops = Number(savedState?.loopCount || 0) + (savedState ? 1 : 0);
    $("#archive-content").innerHTML = `<article class="journal-entry"><time>LOOPS</time><p>已经进入 ${loops} 个星期六清晨。</p></article>${endings.length ? endings.map((ending) => `<article class="journal-entry"><time>${escapeHtml(ending.stamp)}</time><p>${ending.id === "true" ? "星期日，七个人" : "星期日，六个人"}</p></article>`).join("") : '<article class="journal-entry"><time>ENDING</time><p>还没等到星期日。</p></article>'}`;
    this.openModal("archive-modal");
  }

  playReset(loopCount, onDone) {
    const layer = $("#reset-cinematic");
    const canvas = $("#reset-canvas");
    const ctx = canvas.getContext("2d");
    layer.classList.remove("hidden");
    layer.classList.add("flash");
    $(".reset-copy small").textContent=loopCount>0?"按 Enter 跳过":"";
    $("#reset-line-a").textContent = "THE BELL ATTEMPTS A SEVENTH STRIKE";
    $("#reset-line-b").textContent = "SATURDAY · 06:00";
    const start = performance.now();
    let raf = 0;
    const draw = (now) => {
      const t = (now - start) / 1000;
      ctx.fillStyle = "#071315"; ctx.fillRect(0, 0, 768, 480);
      ctx.fillStyle = "#10272b"; ctx.fillRect(0, 250, 768, 230);
      ctx.fillStyle = "#142326"; ctx.beginPath(); ctx.moveTo(0,250); ctx.lineTo(130,120); ctx.lineTo(260,246); ctx.lineTo(390,145); ctx.lineTo(530,248); ctx.lineTo(650,112); ctx.lineTo(768,240); ctx.fill();
      const lineWidth = Math.min(768, Math.max(0, (t - .5) * 260));
      ctx.fillStyle = `rgba(226,237,221,${Math.min(.9, Math.max(0, t - .4) * .32)})`;
      ctx.fillRect((768 - lineWidth) / 2, 286, lineWidth, Math.max(2, (t - 1.4) * 120));
      if (t < 4) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      layer.classList.add("hidden");
      layer.classList.remove("flash");
      document.removeEventListener("keydown", skip);
      onDone?.();
    };
    const skip = (event) => { if (event.key === "Enter" && loopCount > 0) finish(); };
    document.addEventListener("keydown", skip);
    setTimeout(finish, loopCount > 0 ? 4200 : 5600);
  }

  showEnding(id) {
    const trueEnding = id === "true";
    $("#ending-modal").classList.toggle("true", trueEnding);
    $("#ending-kicker").textContent = "SUNDAY · 06:01";
    $("#ending-title").textContent = trueEnding ? "第七声" : "空白的相纸";
    $("#ending-text").innerHTML = trueEnding
      ? "第七声落下去，山那边出了太阳。屋子的影子终于背向了湖面。<br><br>渡船靠岸。你照例数了一遍，数到第七个，艾达朝你挥了挥手。<br>你低头看表。六点零一分。"
      : "渡船靠岸了。码头上站着六个人。<br>你问还有谁没来。多萝西娅把人头又数了一遍，摇摇头。<br><br>手记上还留着一个名字，Ada Rowan。夹在那页里的相纸已经白了。";
    $("#ending-modal").classList.remove("hidden");
  }

  notify(text) {
    this.inspect("维修日志更新", text);
  }
}

export default GameUI;
