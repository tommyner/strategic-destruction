// Steel Horizon HUD icons. Owned by the UI agent. Original line icons on a 24x24 grid.
// Strokes use currentColor; class "f" = solid fill, class "s" = soft fill (25%). Stroke width comes from CSS (--icw).
const I = {
  // resources
  metal: '<path class="s" d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>',
  energy: '<path class="f" d="M13.5 2L4.5 13.5h6.5L9.5 22l9-11.5h-6.5z"/>',
  // economy
  metal_extractor: '<ellipse class="s" cx="12" cy="19.5" rx="8" ry="2.3"/><path d="M8 19l2.6-11h2.8L16 19M9.2 14h5.6M10.6 8V4.5h2.8V8M4 11.5h4.6M15.4 11.5H20M12 19v2.5"/>',
  adv_metal_extractor: '<ellipse class="s" cx="12" cy="19.5" rx="9" ry="2.4"/><path d="M6.5 19l3-12h5l3 12M8.3 13h7.4M9.5 7V3.5h5V7M3 10h6M15 10h6M3 16h3.5M17.5 16H21"/><path class="f" d="M12 9.5l1.4 2h-2.8z"/>',
  metal_maker: '<rect class="s" x="3.5" y="7" width="17" height="13" rx="1.5"/><rect x="3.5" y="7" width="17" height="13" rx="1.5"/><circle cx="12" cy="13.5" r="3.3"/><path d="M12 8.8v1.4M12 16.8v1.4M7.3 13.5h1.4M15.3 13.5h1.4M8 7V4h3v3M13 7V5h3v2"/>',
  solar_tracker: '<path class="s" d="M3 10.5l9-5 9 5-9 5z"/><path d="M3 10.5l9-5 9 5-9 5zM7.5 8l9 5M16.5 8l-9 5M12 15.5V21M8 21h8"/>',
  wind_turbine: '<path d="M12 10l-1 11.5h2L12 10"/><circle class="f" cx="12" cy="9" r="1.5"/><path class="s" d="M12 9c-.6-2.5-.4-5 0-7 .5 2 .7 4.5 0 7zM12 9c2.4.8 4.4 2.3 5.8 3.8-2-.4-4.2-1.6-5.8-3.8zM12 9c-1.8 1.8-4.1 2.9-6 3.4 1.4-1.5 3.4-2.9 6-3.4z"/><path d="M12 9c-.6-2.5-.4-5 0-7 .5 2 .7 4.5 0 7zM12 9c2.4.8 4.4 2.3 5.8 3.8-2-.4-4.2-1.6-5.8-3.8zM12 9c-1.8 1.8-4.1 2.9-6 3.4 1.4-1.5 3.4-2.9 6-3.4zM8 21.5h8"/>',
  tidal_generator: '<path d="M2 17c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0M2 21c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><rect class="s" x="7" y="5" width="10" height="9" rx="1"/><rect x="7" y="5" width="10" height="9" rx="1"/><path d="M12 7.5v4M10 9.5h4M9 5V3h6v2"/>',
  geothermal_plant: '<path class="s" d="M4 21V13h16v8z"/><path d="M4 21V13h16v8M7 13V9h3v4M14 13V8h3v5M2.5 21h19M8.5 6.5c-1-1.2 1-2-.2-3.5M15.5 5.5c-1-1.2 1-2-.2-3.5"/><path d="M8 17h2M14 17h2"/>',
  fusion_reactor: '<circle class="f" cx="12" cy="12" r="2.2"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.6" transform="rotate(-60 12 12)"/>',
  adv_fusion: '<circle class="s" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="10"/><circle class="f" cx="12" cy="12" r="2.6"/><ellipse cx="12" cy="12" rx="7.5" ry="2.8"/><ellipse cx="12" cy="12" rx="7.5" ry="2.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="7.5" ry="2.8" transform="rotate(-60 12 12)"/>',
  energy_storage: '<rect class="s" x="6" y="4.5" width="12" height="17" rx="2"/><rect x="6" y="4.5" width="12" height="17" rx="2"/><path d="M10 4.5V2.5h4v2"/><path class="f" d="M12.8 7.5l-3.6 5.3h2.6l-.6 4.7 3.6-5.3h-2.6z"/>',
  metal_storage: '<path class="s" d="M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3v11c0 1.7-3.1 3-7 3s-7-1.3-7-3z"/><path d="M5 7c0-1.7 3.1-3 7-3s7 1.3 7 3v11c0 1.7-3.1 3-7 3s-7-1.3-7-3zM5 7c0 1.7 3.1 3 7 3s7-1.3 7-3M5 12.5c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  // factories
  bot_lab: '<path class="s" d="M3 21V10l4.5-3 4.5 3 4.5-3L21 10v11z"/><path d="M3 21V10l4.5-3 4.5 3 4.5-3L21 10v11M2 21h20"/><rect x="9" y="12.5" width="6" height="5" rx="1.2"/><path d="M10.8 15h.01M13.2 15h.01M12 12.5v-1.5M9 21v-3.5M15 21v-3.5"/>',
  tank_factory: '<path class="s" d="M3 21V11l6-4v4l6-4v4l6-4v14z"/><path d="M3 21V11l6-4v4l6-4v4l6-4v14M2 21h20"/><rect x="6.5" y="15.5" width="11" height="3" rx="1.5"/><path d="M9.5 15.5v-2h4.5v2M14 14.5h4"/>',
  airfield: '<path class="s" d="M2 18l4-5h16l-4 5z"/><path d="M2 18l4-5h16l-4 5zM8.5 15.5h2M13 15.5h2"/><path class="f" d="M12 2.5c.7 0 1 .8 1 1.6v2.6l5 2.6v1.4l-5-1.3v2.2l1.6 1.1v1.1L12 13.3l-2.6.5v-1.1L11 11.6V9.4L6 10.7V9.3l5-2.6V4.1c0-.8.3-1.6 1-1.6z"/>',
  harbor: '<circle cx="12" cy="5" r="2"/><path d="M12 7v13M8 10.5h8M4.5 13c0 4.2 3.4 7 7.5 7s7.5-2.8 7.5-7M4.5 13l-1.5 1.5M4.5 13l1.6 1.4M19.5 13l1.5 1.5M19.5 13l-1.6 1.4"/>',
  sub_yard: '<path class="s" d="M3 15c0-1.9 3.6-3.4 9-3.4s9 1.5 9 3.4-3.6 3.4-9 3.4-9-1.5-9-3.4z"/><path d="M3 15c0-1.9 3.6-3.4 9-3.4s9 1.5 9 3.4-3.6 3.4-9 3.4-9-1.5-9-3.4zM10 11.6V8.5h4v3.2M12 8.5V5.5M1.5 21.5c2-1.3 3.5-1.3 5 0s3.5 1.3 5 0 3.5-1.3 5 0 3.5 1.3 5 0M1.5 4c2-1.3 3.5-1.3 5 0"/>',
  naval_platform: '<path class="s" d="M3 15h18l-2 3H5z"/><path d="M3 15h18l-2 3H5zM6 15V9h3v6M9 7h9M9 7l-3 2M17 7v5M17 12l-1.2 1.4M17 12l1.2 1.4M1.5 21.5c2-1.3 3.5-1.3 5 0s3.5 1.3 5 0 3.5-1.3 5 0 3.5 1.3 5 0"/>',
  // defence
  mg_turret: '<path class="s" d="M5 21l1.5-5h11l1.5 5z"/><path d="M5 21l1.5-5h11l1.5 5zM7 16c0-3 2.2-5 5-5s5 2 5 5"/><path d="M14 11.8l7-4.3M14.8 13.2l7-4.3"/>',
  cannon_turret: '<path class="s" d="M4 21l1.5-5h13l1.5 5z"/><path d="M4 21l1.5-5h13l1.5 5zM6.5 16c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5"/><path d="M14 11.2l7.5-3.2v2.6L15.5 13" stroke-linejoin="round"/>',
  missile_turret: '<path class="s" d="M4 21l1.5-4h13l1.5 4z"/><path d="M4 21l1.5-4h13l1.5 4zM7 17v-4h10v4"/><path d="M8.5 13V6l1-2 1 2v7M13.5 13V6l1-2 1 2v7"/>',
  heavy_cannon_turret: '<path class="s" d="M3 21l1.6-5.5h14.8L21 21z"/><path d="M3 21l1.6-5.5h14.8L21 21zM5.5 15.5c0-4 3-6.5 6.5-6.5s6.5 2.5 6.5 6.5M8 12h8"/><path d="M14.5 10l7-4.5M15.5 11.6l7-4.5M21 5l1.6 2.6"/>',
  mortar_battery: '<path class="s" d="M3 21l2-4h14l2 4z"/><path d="M3 21l2-4h14l2 4zM9 17l3-7.5 2.6 1-1.6 6.5M11.6 9.3l.8-2.2 2.6 1-.8 2.2"/><path d="M14 5c2-2.2 5-2.5 7-.5" stroke-dasharray="1.6 1.8"/>',
  flak_battery: '<path class="s" d="M4 21l1.5-4h13l1.5 4z"/><path d="M4 21l1.5-4h13l1.5 4zM8.5 17l2.5-8M11 17l2.5-8"/><path d="M17 4.5l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7zM20 10.5l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5zM8 2.5l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/>',
  long_cannon: '<path class="s" d="M2.5 21l2-5h9l2 5z"/><path d="M2.5 21l2-5h9l2 5zM5.5 16c0-2.5 1.6-4.5 3.5-4.5s3.5 2 3.5 4.5"/><path d="M10.5 12.4L21.5 4M11.6 14l11-8.4M18 6.4l1 1.4"/>',
  plasma_artillery: '<path class="s" d="M2.5 21l2-5h9l2 5z"/><path d="M2.5 21l2-5h9l2 5zM5.5 16c0-2.5 1.6-4.5 3.5-4.5s3.5 2 3.5 4.5M10.8 13.2L19 6.6"/><ellipse cx="14" cy="10.2" rx="1" ry="2" transform="rotate(50 14 10.2)"/><ellipse cx="16.6" cy="8.1" rx="1" ry="2" transform="rotate(50 16.6 8.1)"/><circle class="f" cx="20.5" cy="5.4" r="1.6"/>',
  missile_silo: '<path class="s" d="M3 21h18l-1.5-4h-15z"/><path d="M3 21h18l-1.5-4h-15zM6.5 17l1-1.5h2.5M17.5 17l-1-1.5H14"/><path class="s" d="M12 2c1.6 1.4 2.3 3.4 2.3 5.6V15H9.7V7.6C9.7 5.4 10.4 3.4 12 2z"/><path d="M12 2c1.6 1.4 2.3 3.4 2.3 5.6V15H9.7V7.6C9.7 5.4 10.4 3.4 12 2zM9.7 12l-1.7 2.5V16M14.3 12l1.7 2.5V16"/>',
  torpedo_launcher: '<path d="M2 7c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d="M5 15.5c0-1.1.9-2 2-2h9.5l3.5 2-3.5 2H7c-1.1 0-2-.9-2-2z"/><path d="M5 15.5c0-1.1.9-2 2-2h9.5l3.5 2-3.5 2H7c-1.1 0-2-.9-2-2zM5 15.5L3 13.5v4zM10 13.5v4"/><circle cx="3" cy="11" r=".6"/><circle cx="1.8" cy="9.6" r=".5"/>',
  // sensors
  radar_tower: '<path d="M9 21l3-10 3 10M10 17.5h4M7 21h10"/><path class="s" d="M5 8.5a7 7 0 0 0 9.9 0L10 3.6a7 7 0 0 0-5 4.9z"/><path d="M5.7 4.2a7 7 0 0 0 9.9 9.9zM10.6 9.1l2.6-2.6M13.2 6.5l.01.01M16 4a4 4 0 0 1 3 3M17.2 1.6a7 7 0 0 1 5.2 5.2"/>',
  sonar_station: '<path d="M2 6c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d="M9 9h6v4H9z"/><path d="M9 9h6v4H9zM12 13v2.5"/><path d="M8.5 18a5 5 0 0 1 7 0M6 20.8a8.5 8.5 0 0 1 12 0"/>',
  advanced_radar: '<path d="M8 22l4-8 4 8M9.5 19h5"/><path class="s" d="M3.5 10a8.5 4.5 0 0 0 17 0z"/><path d="M3.5 10a8.5 4.5 0 0 0 17 0zM12 10V6.5M12 6.5l.01.01M7 4a7 7 0 0 1 10 0M4.6 1.8a10.5 10.5 0 0 1 14.8 0"/>',
  satellite_uplink: '<g transform="rotate(-35 12 10)"><rect class="s" x="9.5" y="7.5" width="5" height="5" rx=".8"/><rect x="9.5" y="7.5" width="5" height="5" rx=".8"/><path class="s" d="M2 8h6v4H2zM16 8h6v4h-6z"/><path d="M2 8h6v4H2zM16 8h6v4h-6zM8 10h1.5M14.5 10H16M5 8v4M19 8v4M12 12.5V15"/></g><path d="M5 22c1.5-3 4-4.6 7-4.6M3 18.5c1-1.6 2.3-2.6 3.8-3.2"/>',
  // unit classes
  commander: '<path class="s" d="M5 9.5L12 3l7 6.5v6L12 21l-7-5.5z"/><path d="M5 9.5L12 3l7 6.5v6L12 21l-7-5.5z"/><path class="f" d="M12 7.2l1.3 2.7 3 .4-2.2 2.1.5 3L12 14l-2.6 1.4.5-3-2.2-2.1 3-.4z"/>',
  builder: '<path class="s" d="M4 20l7.2-7.2 2.8 2.8L6.8 22.8z" transform="translate(0 -2)"/><path d="M4 18l7.2-7.2M6.8 20.8l7.2-7.2M4 18l2.8 2.8M14.5 4.5a4 4 0 0 0-3.6 5.6l-.3.3 2.8 2.8.3-.3a4 4 0 0 0 5.6-3.6l-2.5 1.5-2.2-.6-.6-2.2z"/>',
  bot: '<rect class="s" x="7" y="3.5" width="10" height="7" rx="2"/><rect x="7" y="3.5" width="10" height="7" rx="2"/><path d="M10 7h.01M14 7h.01M9 10.5v3h6v-3M6 13.5h12M6 13.5l-2 5M18 13.5l2 5M9.5 13.5l-.8 8M14.5 13.5l.8 8"/>',
  tank: '<rect class="s" x="2.5" y="13" width="19" height="6" rx="3"/><rect x="2.5" y="13" width="19" height="6" rx="3"/><path d="M6.5 13v-2.5c0-1.4 1.1-2.5 2.5-2.5h4c1.4 0 2.5 1.1 2.5 2.5V13M15.5 10h7"/><circle cx="6" cy="16" r="1"/><circle cx="10" cy="16" r="1"/><circle cx="14" cy="16" r="1"/><circle cx="18" cy="16" r="1"/>',
  artillery: '<rect class="s" x="2.5" y="15" width="16" height="5" rx="2.5"/><rect x="2.5" y="15" width="16" height="5" rx="2.5"/><path d="M6 15v-3h7v3M10 12L20.5 4.5M11.3 13.4l10-7.2"/>',
  plane: '<path class="s" d="M12 2c.8 0 1.2 1 1.2 2v5.2l8.3 4.5v2l-8.3-2.2v4.6l2.8 2v1.6L12 20.6l-4 1.1v-1.6l2.8-2v-4.6l-8.3 2.2v-2l8.3-4.5V4c0-1 .4-2 1.2-2z"/><path d="M12 2c.8 0 1.2 1 1.2 2v5.2l8.3 4.5v2l-8.3-2.2v4.6l2.8 2v1.6L12 20.6l-4 1.1v-1.6l2.8-2v-4.6l-8.3 2.2v-2l8.3-4.5V4c0-1 .4-2 1.2-2z"/>',
  gunship: '<path class="s" d="M5 12c0-1.7 2.5-3 5.5-3H15l3 3-3 3h-4.5C7.5 15 5 13.7 5 12z"/><path d="M5 12c0-1.7 2.5-3 5.5-3H15l3 3-3 3h-4.5C7.5 15 5 13.7 5 12zM2 5h20M12 5v4M18 12h4M9 15l-1 3h6M20 10v4"/>',
  ship: '<path class="s" d="M2 15h20l-3 5H5z"/><path d="M2 15h20l-3 5H5zM6 15v-3h9v3M9 12V9h4v3M11 9V5M15 12l4-2"/>',
  sub: '<path class="s" d="M2.5 14c0-2.2 4.2-4 9.5-4s9.5 1.8 9.5 4-4.2 4-9.5 4-9.5-1.8-9.5-4z"/><path d="M2.5 14c0-2.2 4.2-4 9.5-4s9.5 1.8 9.5 4-4.2 4-9.5 4-9.5-1.8-9.5-4zM9.5 10.2V7h4.5v3.2M11.5 7V4.5M21.5 14l1.5-2v4z"/>',
  building: '<path class="s" d="M4 21V9l8-5 8 5v12z"/><path d="M4 21V9l8-5 8 5v12M2 21h20M9.5 21v-6h5v6"/>',
  // orders
  move: '<path class="f" d="M4 4l15.5 6.2-6.4 2.4-2.4 6.4z"/><path d="M14 14l6 6"/>',
  attack: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle class="f" cx="12" cy="12" r="1.6"/>',
  patrol: '<path d="M19.5 9A8 8 0 0 0 5 7.5M4.5 15A8 8 0 0 0 19 16.5"/><path class="f" d="M5.5 3.5l-.7 5.4 5.2-1.3zM18.5 20.5l.7-5.4-5.2 1.3z"/>',
  guard: '<path class="s" d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/><path d="M12 2.5l8 3v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  stop: '<path class="s" d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z"/><path d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z"/><rect class="f" x="8.5" y="8.5" width="7" height="7" rx="1"/>',
  reclaim: '<path d="M7.5 8.5L10 4.2c.9-1.5 3.1-1.5 4 0l1.6 2.8M18.5 11l2.4 4.2c.9 1.5-.2 3.4-2 3.4H15M9 18.6H5.1c-1.8 0-2.9-1.9-2-3.4L5 12"/><path class="f" d="M17.5 4.5l-.6 4-3.7-1.6zM12.5 21.5l2.6-3-2.6-2.9zM2.5 9.5L6 11.5l-.3-4z"/>',
  repair: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
  fire: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/><circle class="f" cx="12" cy="12" r="1.3"/>',
  hold: '<circle cx="12" cy="12" r="8"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4M6.3 6.3l11.4 11.4"/>',
  return_fire: '<circle cx="12" cy="12" r="8"/><path d="M8 14.5l4-5 4 5M12 9.5v6"/>',
  // misc
  menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
  pause: '<rect class="f" x="6" y="4.5" width="4" height="15" rx="1"/><rect class="f" x="14" y="4.5" width="4" height="15" rx="1"/>',
  sun: '<circle class="f" cx="12" cy="12" r="4.2"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  moon: '<path class="f" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8"/>',
  warn: '<path class="s" d="M12 3l10 18H2z"/><path d="M12 3l10 18H2zM12 10v5"/><circle class="f" cx="12" cy="18" r="1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle class="f" cx="12" cy="7.5" r="1.1"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
  alert: '<path class="s" d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z"/><path d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8zM12 7v6"/><circle class="f" cx="12" cy="16.5" r="1.1"/>',
  lock: '<rect class="s" x="5" y="10.5" width="14" height="10.5" rx="2"/><rect x="5" y="10.5" width="14" height="10.5" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle class="f" cx="12" cy="15.5" r="1.4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  chevron: '<path d="M4 15l8-5 8 5"/>',
  star: '<path class="f" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>'
};

export const ICON_NAMES = Object.keys(I);

// Category + icon lookup for roster ids (SPEC.md). Unknown ids fall back sensibly.
const BUILD_CAT = {
  metal_extractor: 'eco', adv_metal_extractor: 'eco', metal_maker: 'eco', solar_tracker: 'eco', wind_turbine: 'eco', tidal_generator: 'eco',
  geothermal_plant: 'eco', fusion_reactor: 'eco', adv_fusion: 'eco', energy_storage: 'eco', metal_storage: 'eco',
  mg_turret: 'def', cannon_turret: 'def', missile_turret: 'def', heavy_cannon_turret: 'def', mortar_battery: 'def', flak_battery: 'def',
  long_cannon: 'def', plasma_artillery: 'def', missile_silo: 'def', torpedo_launcher: 'def',
  radar_tower: 'sen', sonar_station: 'sen', advanced_radar: 'sen', satellite_uplink: 'sen'
};
export function catOf(id = '') {
  if (BUILD_CAT[id]) return BUILD_CAT[id];
  if (/^(bot_lab|tank_factory|airfield|harbor|sub_yard|naval_platform)/.test(id)) return 'fac';
  if (/radar|sonar|satellite|jammer|sensor|listening/.test(id)) return 'sen';
  if (/turret|cannon|artillery|battery|silo|launcher|wall|tower|gun|mine|missile|shield/.test(id)) return 'def';
  if (/radar|sonar|satellite|jammer|sensor/.test(id)) return 'sen';
  if (/fac|lab|yard|field|harbor|platform/.test(id)) return 'fac';
  return 'eco';
}
export function iconFor(id = '') {
  if (I[id]) return id;
  const base = id.replace(/_t[1234]$/, '');
  if (I[base]) return base;
  if (/commander/.test(id)) return 'commander';
  if (/builder/.test(id)) return 'builder';
  if (/artillery/.test(id)) return 'artillery';
  if (/gunship/.test(id)) return 'gunship';
  if (/sub/.test(id)) return 'sub';
  if (/fighter|bomber|plane|jet/.test(id)) return 'plane';
  if (/boat|destroyer|cruiser|battleship|ship/.test(id)) return 'ship';
  if (/bot|titan|walker/.test(id)) return 'bot';
  if (/tank|car|vehicle/.test(id)) return 'tank';
  return 'building';
}
export function svg(name, cls = '') {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${I[name] || I.building}</svg>`;
}
