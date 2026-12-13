// Copy the canonical Godot story data and export only runtime geometry from art layouts.
// Run from the repository root with node tools/sync-web.mjs
import fs from 'node:fs';
const read = name => JSON.parse(fs.readFileSync('godot/data/'+name+'.json','utf8'));
const maps = read('maps');
for (const name of ['maps','world']) fs.copyFileSync('godot/data/'+name+'.json','data/'+name+'.json');
const geo = {};
for(const s of maps.regions.concat(maps.places)) {
  const d=read('art_layouts/'+s.id);
  geo[s.id]={
    room:d.canvas.room_rect, range:d.interaction_distance,
    walls:Object.fromEntries(d.collision_rects.map(r=>[r.object_id.replace(/^col_/,''),r.rect])),
    targets:Object.fromEntries(Object.entries(d.gameplay_overrides).map(([k,o])=>[k,o.interaction_rect||o.trigger_rect])),
  };
}
fs.writeFileSync('data/geometry.json',JSON.stringify(geo,null,1)+'\n');
