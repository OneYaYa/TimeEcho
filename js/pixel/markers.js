import {X,Y} from './mesh.js';

// Artwork positions are relative to the authored interaction boxes. Keep the
// boxes in world coordinates, even where the object is high on a wall.
const offsets={
  repair_orders:[-5,-26],player_journal:[-4,-27],player_memory_board:[-6,-40],player_bed:[0,-33],
  inn_ledger:[-18,-11],installation_wrench_pickup:[-11,-18],unnumbered_key_rack:[0,-25],
  square_clock_face:[-4,-17],square_signpost:[0,-34],master_clock_mechanism:[-1,-53],master_console:[0,-36],
  inn_roof_glint:[0,-50],chapel_weather_vane:[-1,-88],photo_lane_signpost:[0,-30],weathered_index_stone:[0,-33],
  chapel_clock_mechanism:[0,-30],chapel_rope:[-3,-23],seventh_hammer:[0,-37],belfry_calibration_rope:[3,-29],
  chapel_install_log:[3,9],studio_counterweight:[0,-24],silver_salt_wall:[-1,-46],
  development_bench:[-10,-35],cross_reference_desk:[-12,-38],tool_identification_cards:[11,-27],
  return_exposure_file:[-27,-16],lighthouse_router:[0,-36],tide_test_console:[0,-40],tide_clock:[0,-42],
  dock_post_low:[0,-8],dock_post_mid:[0,-17],dock_post_high:[0,-25],cave_inscription:[-2,-23],
  witness_slot_seven:[-1,-39],red_erase_lever:[0,-46],white_continue_knob:[0,-46],brake_interface:[0,-39],
  identity_fixing_table:[-12,-32],ada_voice:[0,-47]
};
export const pickups={
  installation_wrench_pickup:'installation_wrench',silver_tuning_fork_pickup:'silver_tuning_fork',
  missing_pin:'chapel_pin',room7_tag_pickup:'room7_tag',spare_lens_pickup:'spare_lens',cave_negative_pickup:'cave_negative'
};
export function available(p,state){
  return p.interactive && !(pickups[p.id] && state.inventory?.[pickups[p.id]]>0);
}
export function anchor(p){
  const [dx,dy]=offsets[p.id]||[0,0];
  return {x:X(p.x+p.w/2)+dx,y:Y(p.y+p.h/2)+dy};
}

// Keep discovery glints on the visible side of the prop.
export function markerPosition(p){
  const {x,y}=anchor(p);
  if(p.id==='three_signal_lights')return {x,y:y-57};
  if(p.id==='installation_wrench_pickup')return {x:x-10,y:y-5};
  if(p.type==='door')return {x,y:y-48};
  return {x,y:y-(pickups[p.id]?14:9)};
}
