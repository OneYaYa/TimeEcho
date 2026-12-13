import { applyLayout } from "./layout.js";
import AIService from "./ai.js";
import Game from "./game.js";

function validateContent(world, maps) {
  if (!world?.game || !Array.isArray(world.npcs) || world.npcs.length !== 7) throw new Error("world.json 必须包含游戏配置与七名居民");
  if (!Array.isArray(maps?.regions) || maps.regions.length < 1 || !Array.isArray(maps?.places)) throw new Error("maps.json 缺少 regions 或 places");
  const ids = new Set([...maps.regions, ...maps.places].map((scene) => scene.id));
  ["town", "inn-yard", "chapel-hill", "photo-lane", "archive-lane", "harbor", "clock-basement", "hidden-darkroom", "low-tide-cave"].forEach((id) => {
    if (!ids.has(id)) throw new Error(`地图缺少关键场景：${id}`);
  });
  const npcIds = new Set(world.npcs.map((npc) => npc.id));
  ["arthur", "beatrice", "conrad", "dorothea", "elias", "florence", "ada"].forEach((id) => {
    if (!npcIds.has(id)) throw new Error(`剧情缺少居民：${id}`);
  });
  return {
    ...world,
    regions: maps.regions,
    places: maps.places,
    story_context: world.storyContext,
  };
}

function showFatal(error) {
  console.error(error);
  const loading = document.getElementById("loading-screen");
  loading.innerHTML = `<div style="max-width:620px;padding:32px;text-align:center;color:#d9c89f"><h1 style="font-family:Georgia,serif;font-weight:400">THE CLOCK FAILED TO START</h1><p style="line-height:1.8;color:#a99f88">${String(error?.message || error)}</p><p style="font-size:11px;color:#687875">请在项目根目录运行 <code>python server.py</code>，不要直接双击 index.html。</p></div>`;
}

async function boot() {
  try {
    const [worldResponse, mapsResponse, geometryResponse] = await Promise.all([
      fetch("./data/world.json", { cache: "no-store" }),
      fetch("./data/maps.json", { cache: "no-store" }),
      fetch("./data/geometry.json", { cache: "no-store" }),
    ]);
    if (!worldResponse.ok) throw new Error(`world.json 读取失败：HTTP ${worldResponse.status}`);
    if (!mapsResponse.ok) throw new Error(`maps.json 读取失败：HTTP ${mapsResponse.status}`);
    if (!geometryResponse.ok) throw new Error(`geometry.json 读取失败：HTTP ${geometryResponse.status}`);
    const content = validateContent(await worldResponse.json(), applyLayout(await mapsResponse.json(), await geometryResponse.json()));
    const ai = new AIService({ timeoutMs: 12000, backendEnabled: !location.hostname.endsWith(".chatgpt.site") });
    const game = new Game(content, ai);
    window.__TIME_ECHO__ = { game, content, ai };
    game.initialize();
    ai.checkBackend().catch(() => {});
  } catch (error) {
    showFatal(error);
  }
}

boot();
