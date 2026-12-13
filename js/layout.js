// Map art can change independently of the Godot-authored walkable space.
function rect([x,y,w,h]) { return {x,y,w,h}; }
export function applyLayout(maps,geometry) {
  for(const scene of [...maps.regions,...maps.places]) {
    const layout=geometry[scene.id];
    scene.layout=layout;
    scene.blockers=Object.values(layout.walls).map(rect);
    for(const target of [...scene.portals,...scene.landmarks]) {
      if(layout.targets[target.id]) Object.assign(target,rect(layout.targets[target.id]));
    }
  }
  return maps;
}
