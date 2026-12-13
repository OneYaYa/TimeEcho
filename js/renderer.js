import { clamp, distance, hashString, rectanglesOverlap } from "./utils.js";
import { available } from "./pixel/markers.js";
import { requirementsMet } from "./simulation.js";

const WIDTH = 768;
const HEIGHT = 480;
const MAX_COLLISION_STEP = 5;
const NPC_ROUTE_GRID = 24;
const NPC_WAYPOINT_EPSILON = 4;
const NPC_ROUTE_CACHE = new Map();

function normalizeRect(item) {
  return {
    x: Number(item.x || 0),
    y: Number(item.y || 0),
    w: Number(item.w ?? item.width ?? 24),
    h: Number(item.h ?? item.height ?? 24),
  };
}

function sceneWidth(scene) {
  return Math.max(1, Number(scene?.width || WIDTH));
}

function sceneHeight(scene) {
  return Math.max(1, Number(scene?.height || HEIGHT));
}

function scenePlaceId(state) {
  return state?.placeId || state?.regionId || "";
}

function portalRevealed(portal, state) {
  return !portal?.revealFlag || Boolean(state?.flags?.[portal.revealFlag]);
}

function portalAccessMet(portal, state) {
  const allRules = portal?.access?.all || [];
  const anyRules = portal?.access?.any || [];
  const allPass = allRules.every((rule) => requirementsMet({ requirements: [rule] }, state).ok);
  const anyPass = !anyRules.length || anyRules.some((rule) => requirementsMet({ requirements: [rule] }, state).ok);
  return allPass && anyPass;
}

function itemPlaceId(item, fallback = "") {
  return item?.placeId || item?.sceneId || fallback;
}

function pointRect(item, defaultSize = 24) {
  const rect = normalizeRect(item || {});
  if (!Number.isFinite(rect.w) || rect.w <= 0) rect.w = defaultSize;
  if (!Number.isFinite(rect.h) || rect.h <= 0) rect.h = defaultSize;
  return rect;
}

function pointToRectDistance(point, rect) {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.w));
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

/** Resolve a macro-region outdoor scene or one of its indoor places. */
export function resolveScene(content, regionId, placeId = regionId) {
  const regions = content?.regions || [];
  const region = regions.find((item) => item.id === regionId) || regions[0] || null;
  if (!region) return null;
  const requested = placeId || regionId || region.id;
  if (requested === region.id) return region;
  const place = (content?.places || []).find((item) => item.id === requested && (!item.regionId || item.regionId === region.id));
  return place || region;
}

export function getCollisionRects(scene) {
  if (scene.blockers) return scene.blockers;
  const obstacles = (scene?.obstacles || []).filter((item) => item.collision !== false).map(normalizeRect);
  const buildings = (scene?.buildings || []).filter((item) => item.collision !== false).flatMap((item) => {
    if (Array.isArray(item.collisionRects) && item.collisionRects.length) return item.collisionRects.map(normalizeRect);
    const rect = normalizeRect(item);
    return [{ ...rect, y: rect.y + rect.h * .36, h: rect.h * .64 }];
  });
  const furniture = (scene?.furniture || []).filter((item) => item.collision !== false).map((item) => {
    const rect = normalizeRect(item);
    const inset = Math.min(4, rect.w * .12);
    return { ...rect, x: rect.x + inset, y: rect.y + rect.h * .35, w: Math.max(2, rect.w - inset * 2), h: Math.max(2, rect.h * .65) };
  });
  const solidZones = (scene?.zones || []).filter((item) => item.collision === true).map(normalizeRect);
  const explicitSolids = [...(scene?.landmarks || []), ...(scene?.decorations || [])]
    .filter((item) => item.collision !== false)
    .flatMap((item) => {
      if (Array.isArray(item.collisionRects) && item.collisionRects.length) return item.collisionRects.map(normalizeRect);
      if (item.collisionRect) return [normalizeRect(item.collisionRect)];
      return item.collision === true ? [normalizeRect(item)] : [];
    });
  return [...obstacles, ...buildings, ...furniture, ...solidZones, ...explicitSolids];
}

function actorFootRect(x, y) {
  return { x: x - 8, y: y - 7, w: 16, h: 13 };
}

export function pointWalkable(scene, x, y, blockers = getCollisionRects(scene)) {
  const foot = actorFootRect(x, y);
  const outside = foot.x < 8 || foot.y < 8
    || foot.x + foot.w > sceneWidth(scene) - 8
    || foot.y + foot.h > sceneHeight(scene) - 8;
  return !outside && !blockers.some((rect) => rectanglesOverlap(foot, rect));
}

function segmentWalkable(scene, from, to, blockers = getCollisionRects(scene)) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const samples = Math.max(1, Math.ceil(length / MAX_COLLISION_STEP));
  for (let index = 0; index <= samples; index += 1) {
    const ratio = index / samples;
    const x = from.x + (to.x - from.x) * ratio;
    const y = from.y + (to.y - from.y) * ratio;
    if (!pointWalkable(scene, x, y, blockers)) return false;
  }
  return true;
}

function npcGridShape(scene) {
  return {
    columns: Math.max(1, Math.floor((sceneWidth(scene) - 24) / NPC_ROUTE_GRID) + 1),
    rows: Math.max(1, Math.floor((sceneHeight(scene) - 24) / NPC_ROUTE_GRID) + 1),
  };
}

function gridPoint(column, row) {
  return { x: 12 + column * NPC_ROUTE_GRID, y: 12 + row * NPC_ROUTE_GRID, column, row };
}

function nearestWalkableGridPoint(scene, point, blockers, connector = null) {
  const { columns, rows } = npcGridShape(scene);
  const centerColumn = clamp(Math.round((point.x - 12) / NPC_ROUTE_GRID), 0, columns - 1);
  const centerRow = clamp(Math.round((point.y - 12) / NPC_ROUTE_GRID), 0, rows - 1);
  const maxRadius = Math.max(columns, rows);
  let best = null;
  let bestDistance = Infinity;
  for (let radius = 0; radius <= maxRadius; radius += 1) {
    for (let row = Math.max(0, centerRow - radius); row <= Math.min(rows - 1, centerRow + radius); row += 1) {
      for (let column = Math.max(0, centerColumn - radius); column <= Math.min(columns - 1, centerColumn + radius); column += 1) {
        if (radius && Math.max(Math.abs(column - centerColumn), Math.abs(row - centerRow)) !== radius) continue;
        const candidate = gridPoint(column, row);
        if (!pointWalkable(scene, candidate.x, candidate.y, blockers)) continue;
        if (connector && !segmentWalkable(scene, connector, candidate, blockers)) continue;
        const candidateDistance = Math.hypot(candidate.x - point.x, candidate.y - point.y);
        if (candidateDistance < bestDistance) {
          best = candidate;
          bestDistance = candidateDistance;
        }
      }
    }
    if (best) return best;
  }
  return null;
}

function reconstructGridPath(cameFrom, nodeByKey, goalKey) {
  const path = [];
  let cursor = goalKey;
  while (cursor) {
    const node = nodeByKey.get(cursor);
    if (node) path.push(node);
    cursor = cameFrom.get(cursor) || null;
  }
  return path.reverse();
}

/** Build a cached, collision-safe route between two schedule points. */
export function planNpcRoute(scene, start, target) {
  const blockers = getCollisionRects(scene);
  const startPoint = { x: Number(start.x), y: Number(start.y) };
  const requestedTarget = { x: Number(target.x), y: Number(target.y) };
  if (![startPoint.x, startPoint.y, requestedTarget.x, requestedTarget.y].every(Number.isFinite)) {
    return { waypoints: [], blockedGoal: true };
  }
  const targetWalkable = pointWalkable(scene, requestedTarget.x, requestedTarget.y, blockers);
  if (targetWalkable && segmentWalkable(scene, startPoint, requestedTarget, blockers)) {
    return { waypoints: [requestedTarget], blockedGoal: false };
  }
  const startNode = nearestWalkableGridPoint(scene, startPoint, blockers, pointWalkable(scene, startPoint.x, startPoint.y, blockers) ? startPoint : null);
  const goalNode = targetWalkable
    ? nearestWalkableGridPoint(scene, requestedTarget, blockers, requestedTarget)
    : nearestWalkableGridPoint(scene, requestedTarget, blockers);
  if (!startNode || !goalNode) return { waypoints: [], blockedGoal: !targetWalkable };

  const nodeKey = (column, row) => `${column}:${row}`;
  const startKey = nodeKey(startNode.column, startNode.row);
  const goalKey = nodeKey(goalNode.column, goalNode.row);
  const open = [{ ...startNode, key: startKey, score: 0 }];
  const openKeys = new Set([startKey]);
  const closed = new Set();
  const cameFrom = new Map();
  const nodeByKey = new Map([[startKey, startNode]]);
  const gScore = new Map([[startKey, 0]]);
  const { columns, rows } = npcGridShape(scene);
  const directions = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
  ];
  let found = false;
  while (open.length) {
    let bestIndex = 0;
    for (let index = 1; index < open.length; index += 1) {
      if (open[index].score < open[bestIndex].score) bestIndex = index;
    }
    const current = open.splice(bestIndex, 1)[0];
    openKeys.delete(current.key);
    if (current.key === goalKey) {
      found = true;
      break;
    }
    if (closed.has(current.key)) continue;
    closed.add(current.key);
    for (const [columnDelta, rowDelta, cost] of directions) {
      const column = current.column + columnDelta;
      const row = current.row + rowDelta;
      if (column < 0 || row < 0 || column >= columns || row >= rows) continue;
      const neighbor = gridPoint(column, row);
      const key = nodeKey(column, row);
      if (closed.has(key) || !pointWalkable(scene, neighbor.x, neighbor.y, blockers)) continue;
      if (columnDelta && rowDelta) {
        const sideA = gridPoint(current.column + columnDelta, current.row);
        const sideB = gridPoint(current.column, current.row + rowDelta);
        if (!pointWalkable(scene, sideA.x, sideA.y, blockers) || !pointWalkable(scene, sideB.x, sideB.y, blockers)) continue;
      }
      const tentative = (gScore.get(current.key) ?? Infinity) + cost;
      if (tentative >= (gScore.get(key) ?? Infinity)) continue;
      cameFrom.set(key, current.key);
      nodeByKey.set(key, neighbor);
      gScore.set(key, tentative);
      const heuristic = Math.hypot(goalNode.column - column, goalNode.row - row);
      const entry = { ...neighbor, key, score: tentative + heuristic };
      if (!openKeys.has(key)) {
        open.push(entry);
        openKeys.add(key);
      } else {
        const existing = open.find((item) => item.key === key);
        if (existing) Object.assign(existing, entry);
      }
    }
  }
  if (!found) return { waypoints: [], blockedGoal: !targetWalkable };

  const gridPath = reconstructGridPath(cameFrom, nodeByKey, goalKey).slice(1);
  const raw = gridPath.map(({ x, y }) => ({ x, y }));
  if (targetWalkable && segmentWalkable(scene, raw.at(-1) || startPoint, requestedTarget, blockers)) raw.push(requestedTarget);
  const simplified = [];
  let anchor = startPoint;
  for (let cursor = 0; cursor < raw.length;) {
    let farthest = cursor;
    for (let candidate = raw.length - 1; candidate >= cursor; candidate -= 1) {
      if (segmentWalkable(scene, anchor, raw[candidate], blockers)) {
        farthest = candidate;
        break;
      }
    }
    simplified.push(raw[farthest]);
    anchor = raw[farthest];
    cursor = farthest + 1;
  }
  return { waypoints: simplified, blockedGoal: !targetWalkable };
}

function moveNpcWithCollision(npcState, scene, dx, dy, blockers = getCollisionRects(scene)) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_COLLISION_STEP));
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let step = 0; step < steps; step += 1) {
    for (const [axis, amount] of [["x", stepX], ["y", stepY]]) {
      if (!amount) continue;
      const nextX = npcState.x + (axis === "x" ? amount : 0);
      const nextY = npcState.y + (axis === "y" ? amount : 0);
      if (pointWalkable(scene, nextX, nextY, blockers)) npcState[axis] += amount;
    }
  }
}

export function movePlayer(state, scene, dx, dy) {
  const player = state.player;
  const startX = player.x;
  const startY = player.y;
  const blockers = getCollisionRects(scene);
  const worldWidth = sceneWidth(scene);
  const worldHeight = sceneHeight(scene);
  const tryAxis = (axis, amount) => {
    if (!amount) return;
    const next = { x: player.x - 8, y: player.y - 7, w: 16, h: 13 };
    if (axis === "x") next.x += amount;
    else next.y += amount;
    const outside = next.x < 8 || next.y < 8 || next.x + next.w > worldWidth - 8 || next.y + next.h > worldHeight - 8;
    if (outside || blockers.some((rect) => rectanglesOverlap(next, rect))) return;
    player[axis] += amount;
  };
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / MAX_COLLISION_STEP));
  const stepX = dx / steps;
  const stepY = dy / steps;
  for (let step = 0; step < steps; step += 1) {
    tryAxis("x", stepX);
    tryAxis("y", stepY);
  }
  return Math.hypot(player.x - startX, player.y - startY) > .01;
}

// All nearby targets share the same range checks for the UI and the E key.
// Overlaps (notably the darkroom door and counterweight) are keyboard-selectable.
export function nearby(state,scene,content){
  const options=[];
  if(!scene || state.player.present===false || state.mode==='observer')return options;
  for(const profile of content.npcs){
    const n=state.npcs[profile.id];
    if(n?.placeId!==scene.id)continue;
    const d=distance(state.player,n);
    const name=profile.id==='ada'&&!state.flags.ada_name_anchored?'暗房中的身影':profile.name;
    if(d<=62)options.push({type:'npc',id:profile.id,value:{profile,state:n},distance:d,label:'与'+name+'交谈',priority:0});
  }
  for(const p of scene.landmarks){
    if(!available(p,state))continue;
    const d=pointToRectDistance(state.player,p);
    if(d<=(scene.layout?.range||52))options.push({type:'landmark',id:p.id,value:p,distance:d,label:p.label,priority:1});
  }
  for(const p of scene.portals){
    if(p.disabled||!portalRevealed(p,state)||!portalAccessMet(p,state))continue;
    const d=pointToRectDistance(state.player,p);
    if(d<=58)options.push({type:'portal',id:p.id,value:p,distance:d,label:p.label,priority:p.revealFlag?-1:2});
  }
  return options.sort((a,b)=>Math.abs(a.distance-b.distance)<=4?a.priority-b.priority:a.distance-b.distance);
}

// Some legacy saves or entry coordinates can straddle the updated collision boxes.
export function settle(player,scene){
  if(pointWalkable(scene,player.x,player.y))return;
  // Legacy stair spawns can intersect a railing. Project onto the aisle
  // side so the first step away from the stairs is unobstructed.
  for(const [id,[x,y,w,h]] of Object.entries(scene.layout?.walls||{})){
    if(!id.includes('stairs')||player.x<x-8||player.x>x+w+8||player.y<y-6||player.y>y+h+7)continue;
    const aisle=x>scene.width/2?x-10:x+w+10;
    if(pointWalkable(scene,aisle,player.y)){player.x=aisle;return;}
  }
  const max=Math.max(scene.width,scene.height);
  for(let r=1;r<=max;r++)for(let n=-r;n<=r;n++){
    for(const [dx,dy] of [[n,r],[-n,-r],[r,n],[-r,-n]]){
      if(pointWalkable(scene,player.x+dx,player.y+dy)){
        player.x+=dx;player.y+=dy;return;
      }
    }
  }
}

export function nearestNpc(state, content, maxDistance = 58) {
  if (state?.mode === "observer" || state?.player?.present === false) return null;
  let result = null;
  let best = maxDistance;
  const currentPlace = scenePlaceId(state);
  (content.npcs || []).forEach((npc) => {
    const npcState = state.npcs[npc.id];
    const npcPlace = itemPlaceId(npcState, itemPlaceId(npc, npcState?.regionId || npc.regionId || npc.region));
    if (!npcState || npcState.regionId !== state.regionId || npcPlace !== currentPlace) return;
    const currentDistance = distance(state.player, npcState);
    if (currentDistance < best) {
      best = currentDistance;
      result = { profile: npc, state: npcState, distance: currentDistance };
    }
  });
  return result;
}

export function nearestLandmark(state, scene, maxDistance = 48, content = null) {
  if (state?.mode === "observer" || state?.player?.present === false) return null;
  if (!scene || scene.id !== scenePlaceId(state)) return null;
  let result = null;
  let best = maxDistance;
  const landmarks = scene.landmarks || [];
  landmarks.forEach((landmark) => {
    if (itemPlaceId(landmark, scene.id) !== scenePlaceId(state)) return;
    if (!available(landmark,state)) return;
    const currentDistance = pointToRectDistance(state.player, pointRect(landmark, 24));
    if (currentDistance < best) {
      best = currentDistance;
      result = { ...landmark, distance: currentDistance };
    }
  });
  return result;
}

/** Find the closest door, gate, cave mouth, or other scene transition. */
export function nearestPortal(state, sceneOrContent, maxDistance = 52) {
  if (!state?.player) return null;
  const scene = Array.isArray(sceneOrContent?.regions)
    ? resolveScene(sceneOrContent, state.regionId, scenePlaceId(state))
    : sceneOrContent;
  if (!scene || scene.id !== scenePlaceId(state)) return null;
  let result = null;
  let best = maxDistance;
  (scene.portals || []).forEach((portal) => {
    if (portal.disabled || !portalRevealed(portal, state) || itemPlaceId(portal, scene.id) !== scenePlaceId(state)) return;
    if (!portalAccessMet(portal, state)) return;
    const rect = pointRect(portal, 24);
    const currentDistance = pointToRectDistance(state.player, rect);
    if (currentDistance < best) {
      best = currentDistance;
      result = { ...portal, distance: currentDistance };
    }
  });
  return result;
}

export function updateNpcMovement(state, content, deltaSeconds) {
  (content.npcs || []).forEach((npc) => {
    const npcState = state.npcs[npc.id];
    if (!npcState) return;
    const scene = resolveScene(content, npcState.regionId, npcState.placeId || npcState.regionId);
    if (!scene) return;
    const target = { x: Number(npcState.targetX), y: Number(npcState.targetY) };
    if (![target.x, target.y, npcState.x, npcState.y].every(Number.isFinite)) return;
    if (Math.hypot(target.x - npcState.x, target.y - npcState.y) < 1 && pointWalkable(scene,npcState.x,npcState.y)) {
      NPC_ROUTE_CACHE.delete(npc.id);
      return;
    }
    const blockers = getCollisionRects(scene);
    if (!pointWalkable(scene, npcState.x, npcState.y, blockers)) {
      const recovery = nearestWalkableGridPoint(scene, npcState, blockers);
      if (recovery && Math.hypot(recovery.x - npcState.x, recovery.y - npcState.y) <= NPC_ROUTE_GRID * 3) {
        npcState.x = recovery.x;
        npcState.y = recovery.y;
      }
    }
    const routeKey = `${scene.id}:${Math.round(target.x)}:${Math.round(target.y)}`;
    let route = NPC_ROUTE_CACHE.get(npc.id);
    const routeDiscontinuous = route && Number.isFinite(route.lastX) && Number.isFinite(route.lastY)
      && Math.hypot(npcState.x - route.lastX, npcState.y - route.lastY) > NPC_ROUTE_GRID * 2;
    if (!route || route.key !== routeKey || routeDiscontinuous) {
      route = {
        key: routeKey,
        ...planNpcRoute(scene, npcState, target),
        index: 0,
        stuckFor: 0,
        lastX: npcState.x,
        lastY: npcState.y,
      };
      NPC_ROUTE_CACHE.set(npc.id, route);
    }
    while (route.index < route.waypoints.length
      && Math.hypot(route.waypoints[route.index].x - npcState.x, route.waypoints[route.index].y - npcState.y) <= NPC_WAYPOINT_EPSILON) {
      route.index += 1;
    }
    route.lastX = npcState.x;
    route.lastY = npcState.y;
    if (route.index >= route.waypoints.length) return;
    const waypoint = route.waypoints[route.index];
    const dx = waypoint.x - npcState.x;
    const dy = waypoint.y - npcState.y;
    const length = Math.hypot(dx, dy);
    if (length < .01) return;
    if (Math.abs(dx) > Math.abs(dy)) npcState.facing = dx > 0 ? "right" : "left";
    else npcState.facing = dy > 0 ? "down" : "up";
    const speed = 16 + (hashString(npc.id) % 12);
    const travel = Math.min(length, speed * deltaSeconds);
    const previousX = npcState.x;
    const previousY = npcState.y;
    moveNpcWithCollision(npcState, scene, dx / length * travel, dy / length * travel, blockers);
    const moved = Math.hypot(npcState.x - previousX, npcState.y - previousY);
    route.lastX = npcState.x;
    route.lastY = npcState.y;
    route.stuckFor = moved > .01 ? 0 : route.stuckFor + deltaSeconds;
    if (route.stuckFor > .6) {
      NPC_ROUTE_CACHE.set(npc.id, {
        key: routeKey,
        ...planNpcRoute(scene, npcState, target),
        index: 0,
        stuckFor: 0,
        lastX: npcState.x,
        lastY: npcState.y,
      });
    }
  });
}

export { WorldRenderer } from "./pixel/world.js";
export const CANVAS_SIZE = { width: WIDTH, height: HEIGHT };
