// Strategic Destruction HUD icons. Owned by the UI agent. Original line icons on a 24x24 grid.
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
  sub_yard: '<path class="s" d="M3 15c0-1.9 3.6-3.4 9-3.4s9 1.5 9 3.4-3.6 3.4-9 3.4-9-1.5-9-3.4z"/><path d="M3 15c0-1.9 3.6-3.4 9-3.4s9 1.5 9 3.4-3.6 3.4-9 3.4-9-1.5-9-3.4zM10 11.6V8.5h4v3.2M12 8.5V5.5M1.5 21.5c2-1.3 3.5-1.3 5 0s3.5 1.3 5 0 3.5-1.3 5 0 3.5 1.3 5 0M1.5 4c2-1.3 3.5-1.3 5 0"/>',
  seaplane_base: '<path class="s" d="M3 14.500h13l5 3.500H5z"/><path d="M3 14.500h13l5 3.500H5zM17.500 14.500l.6-7h1.800l.6 8M17.500 7.500h3l-.5-2h-2zM15 5.500l-1.500-.7M23 5.500l-.6-.3"/><path class="f" d="M8.500 3.500c.5 0 .8.6.8 1.300v1.700l4.200.6v1.300l-4.200-.1v2l1.500.7v.9H6.200V11l1.500-.7v-2l-4.200.1V7.100l4.200-.6V4.800c0-.7.300-1.300.800-1.300z"/><path d="M1.500 21.500c2-1.300 3.500-1.300 5 0s3.500 1.300 5 0 3.500-1.300 5 0 3.500 1.300 5 0"/>',
  naval_platform: '<path class="s" d="M3 15h18l-2 3H5z"/><path d="M3 15h18l-2 3H5zM6 15V9h3v6M9 7h9M9 7l-3 2M17 7v5M17 12l-1.2 1.4M17 12l1.2 1.4M1.5 21.5c2-1.3 3.5-1.3 5 0s3.5 1.3 5 0 3.5-1.3 5 0 3.5 1.3 5 0"/>',
  // defence
  mg_turret: '<path class="s" d="M5 21l1.5-5h11l1.5 5z"/><path d="M5 21l1.5-5h11l1.5 5zM7 16c0-3 2.2-5 5-5s5 2 5 5"/><path d="M14 11.8l7-4.3M14.8 13.2l7-4.3"/>',
  cannon_turret: '<path class="s" d="M4 21l1.5-5h13l1.5 5z"/><path d="M4 21l1.5-5h13l1.5 5zM6.5 16c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5"/><path d="M14 11.2l7.5-3.2v2.6L15.5 13" stroke-linejoin="round"/>',
  long_aa: '<path class="s" d="M2 21l1.6-4h16.8L22 21z"/><path d="M2 21l1.6-4h16.8L22 21zM5 17l1-3h12l1 3"/><path class="s" d="M6.4 14V6l1.5-3.4L9.4 6v8zM10.5 14V4.6L12 1.2l1.5 3.4V14zM14.6 14V6l1.5-3.4L17.6 6v8z"/><path d="M6.4 14V6l1.5-3.4L9.4 6v8zM10.5 14V4.6L12 1.2l1.5 3.4V14zM14.6 14V6l1.5-3.4L17.6 6v8z"/>',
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
  coastal_sonar: '<path class="s" d="M4 20.500h9l-1.500-4h-6z"/><path d="M1.500 20.500h13M4 20.500l1.500-4h6l1.500 4M8.500 16.500v-4"/><path class="s" d="M5 6.500a5 5 0 0 0 7 6z"/><path d="M5 6.500a5 5 0 0 0 7 6zM8.500 9.500l2-2.500M14 4.500a8 8 0 0 1 3 6.500M17 2a12 12 0 0 1 4 9M15 20.500c1.500-1.200 2.500-1.200 4 0s2.500 1.200 3.500.4"/>',
  sonar_vehicle: '<path class="s" d="M2 13h13V9h4l3 4v4H2z"/><path d="M2 13h13V9h4l3 4v4H2z"/><circle cx="6" cy="18.500" r="2"/><circle cx="17.500" cy="18.500" r="2"/><path d="M8 13v-3M5 4.500a4 4 0 0 0 6 5zM12 2.500a6 6 0 0 1 2 5"/>',
  sonar_boat: '<path class="s" d="M2 13h19l-3 5H5z"/><path d="M2 13h19l-3 5H5zM9 13V9h5v4M11.500 9V6.500M8.500 4.500a4.200 4.200 0 0 1 6 0M6.500 2.200a7.500 7.500 0 0 1 10 0"/><path d="M8.500 20.500a5 5 0 0 0 6 0"/>',
  sonar_plane: '<path class="s" d="M12 2l1.500 6 8 2v2l-8-.5-.5 5 2.500 2v1h-7v-1l2.500-2-.5-5-8 .5v-2l8-2z"/><path d="M12 2l1.500 6 8 2v2l-8-.5-.5 5 2.500 2v1h-7v-1l2.500-2-.5-5-8 .5v-2l8-2z"/><path d="M9 21.700a5 5 0 0 0 6 0M3 16a5 5 0 0 0 1.500 3.500M21 16a5 5 0 0 1-1.500 3.500"/>',
  sonar_station: '<path d="M2 6c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d="M9 9h6v4H9z"/><path d="M9 9h6v4H9zM12 13v2.5"/><path d="M8.5 18a5 5 0 0 1 7 0M6 20.8a8.5 8.5 0 0 1 12 0"/>',
  advanced_radar: '<path d="M8 22l4-8 4 8M9.5 19h5"/><path class="s" d="M3.5 10a8.5 4.5 0 0 0 17 0z"/><path d="M3.5 10a8.5 4.5 0 0 0 17 0zM12 10V6.5M12 6.5l.01.01M7 4a7 7 0 0 1 10 0M4.6 1.8a10.5 10.5 0 0 1 14.8 0"/>',
  satellite_uplink: '<g transform="rotate(-35 12 10)"><rect class="s" x="9.5" y="7.5" width="5" height="5" rx=".8"/><rect x="9.5" y="7.5" width="5" height="5" rx=".8"/><path class="s" d="M2 8h6v4H2zM16 8h6v4h-6z"/><path d="M2 8h6v4H2zM16 8h6v4h-6zM8 10h1.5M14.5 10H16M5 8v4M19 8v4M12 12.5V15"/></g><path d="M5 22c1.5-3 4-4.6 7-4.6M3 18.5c1-1.6 2.3-2.6 3.8-3.2"/>',
  // ROUND 3 buildings and units
  gatling_tower: '<path class="s" d=" M8 21l1.2-9h5.6L16 21z"/><path d="M8 21l1.2-9h5.6L16 21zM6 21h12M9 16h6"/><path d="M7.5 12V8.5h7V12M14.5 9H22M14.5 10.4H22M14.5 11.8H22M20 8.4v4M11 8.5V6"/>',
  wall_segment: '<path class="s" d=" M2.5 8h19v12h-19z"/><path d="M2.5 8h19v12h-19zM2.5 14h19M8 8v6M15 8v6M5.5 14v6M12 14v6M18.5 14v6M2.5 8V5.5h3V8M10.5 8V5.5h3V8M18.5 8V5.5h3V8"/>',
  naval_mine_field: '<path d="M2 4.5c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M12 8.2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z"/><path d="M12 8.2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 8.2V6.4M12 16.2V21M8 12.2H6.2M16 12.2h1.8M9.2 9.4L8 8.2M14.8 9.4L16 8.2M9.2 15L8 16.2M14.8 15l1.2 1.2M9.5 21.5h5"/><circle class="f" cx="3.6" cy="17" r="1.6"/><circle class="f" cx="20.4" cy="17" r="1.6"/>',
  laser_turret: '<path class="s" d=" M3 21l1.6-4.5h14.8L21 21z"/><path d="M3 21l1.6-4.5h14.8L21 21zM7 16.5c0-3 2.2-5.3 5-5.3 1.6 0 3 .7 4 1.9"/><path d="M14.2 9.2l3 3.2M13.6 11.8L22 3.5"/><path d="M19.2 2.5v2M22 6.6h-2M17.5 5l-1-1"/><circle class="f" cx="11.6" cy="14" r="1.3"/>',
  depth_cannon: '<path class="s" d="M3 13l1.500-4h6l1.500 4z"/><path d="M3 13l1.500-4h6l1.500 4zM7 9l4.500-5.500 2.600 2.200L10 10.500"/><circle class="s" cx="18" cy="7" r="2.200"/><circle cx="18" cy="7" r="2.200"/><path d="M2 16.500c2-1.500 3.500-1.500 5 0s3.500 1.500 5 0 3.500-1.500 5 0 3.500 1.500 5 0"/><path d="M9 21.500h8.500c1 0 1.800-.6 1.800-1.300S18.500 19 17.500 19H9c-1 0-1.800.6-1.800 1.250S8 21.500 9 21.500z"/>',
  heavy_depth_cannon: '<path class="s" d="M2 13.500l1.500-4.500h7.500l1.500 4.500z"/><path d="M2 13.500l1.500-4.500h7.500l1.500 4.500zM4.500 9L8 3l2 1.200L7.300 9M8.500 9L12.500 3.500l1.900 1.400L11.300 9"/><circle cx="17" cy="4.500" r="1.800"/><circle cx="20" cy="9" r="1.800"/><path d="M2 16.500c2-1.500 3.500-1.500 5 0s3.500 1.500 5 0 3.500-1.500 5 0 3.500 1.500 5 0"/><path d="M8 21.800h10c1.200 0 2-.6 2-1.400s-.8-1.400-2-1.400H8c-1.200 0-2 .6-2 1.400s.8 1.400 2 1.400z"/>',
  float_fighter: '<path class="s" d="M12 1.500l1.500 6 7.500 4v1.500L13.500 12l-.5 3.500 2.500 1.500v1.200H8.500V17l2.500-1.500-.5-3.500L3 13v-1.500l7.500-4z"/><path d="M12 1.500l1.500 6 7.500 4v1.500L13.500 12l-.5 3.500 2.500 1.500v1.200H8.500V17l2.500-1.500-.5-3.500L3 13v-1.500l7.500-4zM6.500 13.500v7M17.500 13.500v7M5.700 15l.8-1.500.8 1.500v4.500H5.700zM16.700 15l.8-1.500.8 1.500v4.500h-1.600z"/>',
  torpedo_plane: '<path class="s" d="M12 1.500c.9 0 1.400 1 1.400 2.300v3l8.100 1.700v2.300l-8.100-.4v4l2.600 1.200v1.300h-8v-1.300l2.600-1.200v-4l-8.100.4V8.500l8.100-1.700v-3c0-1.300.5-2.300 1.400-2.300z"/><path d="M12 1.500c.9 0 1.400 1 1.400 2.300v3l8.100 1.700v2.300l-8.100-.4v4l2.600 1.200v1.300h-8v-1.300l2.600-1.200v-4l-8.100.4V8.500l8.100-1.700v-3c0-1.300.5-2.300 1.400-2.300z"/><path d="M6 21.200h10.500l2-1-2-1H6zM6 19l-1.800-.7M6 21.400l-1.800.7"/>',
  coastal_gun: '<path d="M2 21c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M2 18v-5h9.5l2 5z"/><path d="M2 18v-5h9.5l2 5M4 13c0-2.6 1.6-4.4 3.8-4.4S11.5 10.4 11.5 13"/><path d="M10.4 9.8L21 6.5l.5 1.9-10 3.1M18.2 7.4l.5 1.9"/><path d="M15.5 18h6"/>',
  shield_generator: '<path d="M2.5 18a9.5 9.5 0 0 1 19 0"/><path class="s" d=" M2.5 18a9.5 9.5 0 0 1 19 0z"/><path d="M7 18a5 5 0 0 1 10 0"/><path class="s" d=" M9 21l1.2-6h3.6L15 21z"/><path d="M9 21l1.2-6h3.6L15 21zM4 21h16"/><circle class="f" cx="12" cy="13" r="1.4"/>',
  anti_missile: '<path class="s" d=" M3 21l1.5-3.5h9L15 21z"/><path d="M3 21l1.5-3.5h9L15 21zM6 17.5l1.2-6 4.6 1-1.2 5"/><path d="M9 11.6L14 5.6M14 5.6l-.3 2.4M14 5.6l-2.4.4"/><path d="M22 2.5l-4.6 5.2M22 2.5l-2.8.5M22 2.5l-.4 2.8"/><path class="f" d=" M15.8 6.6l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z"/>',
  rail_artillery: '<path class="s" d=" M2.5 21l2-4.5h9l2 4.5z"/><path d="M2.5 21l2-4.5h9l2 4.5zM6 16.5l1.5-4.2h4l1 4.2"/><path d="M8.5 12.3L20 3.2M11 13.6l11-8.7M12 9.5l1.6 2M15 7.2l1.6 2M18 4.8l1.6 2"/><circle class="f" cx="21.6" cy="3.4" r="1"/>',
  rapid_howitzer: '<path class="s" d=" M2.5 21l2-4.5h10l2 4.5z"/><path d="M2.5 21l2-4.5h10l2 4.5zM5.5 16.5c0-2.8 1.8-4.8 4-4.8s4 2 4 4.8"/><path d="M9.2 11.6L18.5 3M10.6 12L20 3.6M12 13l9.4-8.4M18.5 3l2.9 1.6M15 6.4l2.8 1.8"/><circle class="f" cx="9.5" cy="15" r="1.2"/>',
  lone_howitzer: '<path class="s" d="M3 21l1.500-4h13l1.500 4z"/><path d="M3 21l1.500-4h13l1.500 4zM6 17c0-3 2-5 5-5s5 2 5 5"/><path d="M8.500 12.500L12 5M14 13.500L17.500 7M12 5l5.500 2M11 3.500l7.500 3"/>',
  farreach_cannon: '<path class="s" d="M2 21l1.500-4h9l1.500 4z"/><path d="M2 21l1.500-4h9l1.500 4zM5 17l1-4h4l1 4M7 12.500L22 4M8.500 14L22.500 6"/><path d="M12.500 9.500L10.500 5M10.500 5L5.500 11.500M10.500 5L20 5"/>',
  highspan_cannon: '<path class="s" d="M2 21.500h16v-2.500H2z"/><path d="M2 21.500h16v-2.500H2zM4 19l5-9 5 9M6.200 15h5.600"/><path d="M5 12.500L22 2.500M6 14.200L22.600 4.400M3.500 11.500l3.500 4"/><circle class="f" cx="9" cy="10.800" r="1.300"/>',
  cataclysm_cannon: '<path class="s" d="M1 22.500h22l-3-4.500H4z"/><path d="M1 22.500h22l-3-4.500H4zM6 18l1-5h7l1.500 5"/><path class="s" d="M4.500 11.500L19 1.500l3.500 4.500L8 15.500z"/><path d="M4.500 11.500L19 1.500l3.500 4.500L8 15.500zM9 8.500l3.300 4.200M13 5.700l3.300 4.300M17 3l3.400 4.400"/><path class="f" d="M12.500 18l-2.500 3h2l-1 1.500 3-2.500h-2l1.500-2z"/>',
  worldspan_cannon: '<path class="s" d="M1 22h19l-2-3.500H3z"/><path d="M1 22h19l-2-3.500H3zM5 18.500l1.500-6h5l2 6"/><path d="M4.500 12L22 1.500M6.500 14.500L23 4.500M10 9L8.500 6M14 6.500L12.500 3.500M13 10.500l1.700 2.800M17 8l1.700 2.800"/><circle class="f" cx="9" cy="12" r="1.300"/>',
  march_artillery: '<rect class="s" x="3.500" y="15" width="14" height="4" rx="2"/><rect x="3.500" y="15" width="14" height="4" rx="2"/><path d="M7 15v-3h6v3M9.500 12L21 3.500M11 13.500L22 5.500M3.500 17L1 21.500M17.500 17l2.500 4.500M0 21.500h3M18.500 21.500h3"/>',
  continental_cannon: '<path class="s" d=" M1.5 21.5l1.8-4.5h13.4l1.8 4.5z"/><path d="M1.5 21.5l1.8-4.5h13.4l1.8 4.5zM5 17v-3.5h7.5V17"/><path d="M6.4 13.5L19.8 1.8l2.4 2.7L10.4 14.6M9.6 10.6l2.5 2.8M14 6.8l2.4 2.8M18.2 3.2l2.4 2.7"/><circle class="f" cx="8.6" cy="15.4" r="1"/>',
  apex_turret: '<path class="s" d=" M2 21.5l2-5h16l2 5z"/><path d="M2 21.5l2-5h16l2 5zM5 16.5l1.4-5.5h11.2l1.4 5.5M8.5 11l1-3h5l1 3"/><path d="M8 13H1.5M8 15H1.5M16 13h6.5M16 15h6.5M10.5 8V2.5M13.5 8V2.5"/><circle class="f" cx="12" cy="13.6" r="1.6"/>',
  doomsday_silo: '<path class="s" d=" M1.5 21.5h21l-2.4-4.5H3.9z"/><path d="M1.5 21.5h21l-2.4-4.5H3.9zM6 17l-3.4-3.6M18 17l3.4-3.6"/><path class="s" d=" M12 1.2c2.4 1.8 3.4 4.4 3.4 7.4V17H8.6V8.6c0-3 1-5.6 3.4-7.4z"/><path d="M12 1.2c2.4 1.8 3.4 4.4 3.4 7.4V17H8.6V8.6c0-3 1-5.6 3.4-7.4z"/><circle class="f" cx="12" cy="10" r="1.1"/><path class="f" d=" M12 8.2l-1.5-2.6h3zM10.4 10.9l-2.2 2.2-1-2.6zM13.6 10.9l3.2-.4-1 2.6z"/>',
  sonar_buoy: '<path d="M2 13c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M9 11.5l1-5h4l1 5z"/><path d="M9 11.5l1-5h4l1 5zM12 6.5V2.5"/><path d="M8.8 17a4.6 4.6 0 0 1 6.4 0M6.4 20a8 8 0 0 1 11.2 0"/><circle class="f" cx="12" cy="2.6" r="1.1"/>',
  advanced_sonar: '<path d="M2 5c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M7.5 8h9l-1.5 5h-6z"/><path d="M7.5 8h9l-1.5 5h-6zM12 13v1.5M9.5 5.5V8M14.5 5.5V8"/><path d="M9.4 16.8a3.8 3.8 0 0 1 5.2 0M7 19.2a7.4 7.4 0 0 1 10 0M4.6 21.8a11 11 0 0 1 14.8 0"/>',
  deep_sonar_array: '<path d="M2 3.5c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M3 8.5h5v4H3zM9.5 8.5h5v4h-5zM16 8.5h5v4h-5z"/><path d="M3 8.5h5v4H3zM9.5 8.5h5v4h-5zM16 8.5h5v4h-5zM8 10.5h1.5M14.5 10.5H16M12 5v3.5"/><path d="M3.6 15.5a2.8 2.8 0 0 1 3.8 0M10.1 15.5a2.8 2.8 0 0 1 3.8 0M16.6 15.5a2.8 2.8 0 0 1 3.8 0M6 19a8.8 8.8 0 0 1 12 0M3.5 21.8a12.4 12.4 0 0 1 17 0"/>',
  radar_jammer: '<path d="M9.5 21.5l2.5-9 2.5 9M10.4 18h3.2M7 21.5h10"/><circle class="f" cx="12" cy="9.5" r="1.7"/><path d="M7.8 13a5.6 5.6 0 0 1 0-7M16.2 13a5.6 5.6 0 0 0 0-7M5 15a9.4 9.4 0 0 1 0-11M19 15a9.4 9.4 0 0 0 0-11"/><path d="M3 2.5l18 14"/>',
  long_range_radar: '<path class="s" d=" M4 21.5l1.5-4h13l1.5 4z"/><path d="M4 21.5l1.5-4h13l1.5 4z"/><path class="s" d=" M3.5 3.5h17v10h-17z"/><path d="M3.5 3.5h17v10h-17zM3.5 6.8h17M3.5 10.2h17M9.2 3.5v10M14.8 3.5v10M9 13.5v4M15 13.5v4"/>',
  orbital_network: '<circle class="s" cx="12" cy="13" r="5"/><circle cx="12" cy="13" r="5"/><path d="M7 13h10M12 8c-2.4 3-2.4 7 0 10M12 8c2.4 3 2.4 7 0 10"/><ellipse cx="12" cy="13" rx="10.5" ry="4" transform="rotate(-28 12 13)"/><path class="f" d="M19 5.6l2.4-1.2 1 2-2.4 1.2zM1.8 18.6l2.4-1.2 1 2-2.4 1.2zM10.8 1.4h2.6v2.2h-2.6z"/><path d="M12 3.6V6"/>',
  apex_extractor: '<ellipse class="s" cx="12" cy="19.8" rx="10" ry="2.4"/><path d="M4.5 19.5L9 6h6l4.5 13.5M6.4 14h11.2M7.8 9.8h8.4M9 6V2.5h6V6M1.5 11.5h5.6M16.9 11.5h5.6M1.5 11.5V16M22.5 11.5V16M12 6v13"/><path class="f" d=" M12 9l2 3.4h-4zM12 15l1.6 3h-3.2z"/>',
  adv_metal_maker: '<rect class="s" x="2" y="7.5" width="20" height="13" rx="1.5"/><rect x="2" y="7.5" width="20" height="13" rx="1.5"/><circle cx="7.6" cy="14" r="2.9"/><circle cx="16.4" cy="14" r="2.9"/><circle class="f" cx="7.6" cy="14" r="1"/><circle class="f" cx="16.4" cy="14" r="1"/><path d="M5 7.5V3.5h3v4M10.5 7.5V5h3v2.5M16 7.5V3.5h3v4M10.5 14h3"/>',
  adv_solar: '<path class="s" d=" M1.5 13l5-8h11l5 8z"/><path d="M1.5 13l5-8h11l5 8zM9.2 5L7.4 13M14.8 5l1.8 8M4 9h16M12 13v8M7 21h10M12 17l-5-4M12 17l5-4"/><path class="f" d=" M12 .8l.7 1.5 1.5.7-1.5.7-.7 1.5-.7-1.5-1.5-.7 1.5-.7z"/>',
  adv_wind_turbine: '<path d="M12 3v18.5M7 21.5h10"/><path class="s" d=" M12 4.5c4.5 0 6.5 3 6.5 6s-2 6-6.5 6z"/><path d="M12 4.5c4.5 0 6.5 3 6.5 6s-2 6-6.5 6"/><path class="s" d=" M12 4.5c-4.5 0-6.5 3-6.5 6s2 6 6.5 6z"/><path d="M12 4.5c-4.5 0-6.5 3-6.5 6s2 6 6.5 6M5.5 10.5h13M2.5 5.5h2.6M1.5 10.5h2M2.5 15.5h2.6"/>',
  apex_reactor: '<path class="s" d="M12 1.5l9 5.2v10.6l-9 5.2-9-5.2V6.7z"/><path d="M12 1.5l9 5.2v10.6l-9 5.2-9-5.2V6.7zM12 1.5v5M21 17.3l-4.4-2.6M3 17.3l4.4-2.6"/><circle cx="12" cy="12" r="5.2"/><path class="f" d="M13 7.8l-4 5.2h2.6l-.8 3.6 4-5.2h-2.6z"/>',
  adv_energy_storage: '<rect class="s" x="2.5" y="5" width="8.5" height="16" rx="1.6"/><rect x="2.5" y="5" width="8.5" height="16" rx="1.6"/><rect class="s" x="13" y="5" width="8.5" height="16" rx="1.6"/><rect x="13" y="5" width="8.5" height="16" rx="1.6"/><path d="M5.2 5V3h3v2M15.7 5V3h3v2M11 9h2M11 17h2"/><path class="f" d=" M7.4 8.5L4.6 13h2l-.4 4 2.8-4.5H7zM17.9 8.5L15.1 13h2l-.4 4 2.8-4.5h-2z"/>',
  adv_metal_storage: '<path class="s" d=" M2 9c0-1.2 2.2-2.2 5-2.2S12 7.8 12 9v10c0 1.200-2.200 2.200-5 2.200S2 20.200 2 19z"/><path d="M2 9c0-1.200 2.200-2.200 5-2.200S12 7.800 12 9v10c0 1.200-2.200 2.200-5 2.200S2 20.200 2 19zM2 9c0 1.200 2.200 2.200 5 2.200S12 10.200 12 9M2 14c0 1.200 2.200 2.200 5 2.200s5-1 5-2.200"/><path d="M12 6.800V5c0-1.200 2.200-2.200 5-2.200S22 3.800 22 5v14c0 1.200-2.200 2.200-5 2.200-2.200 0-4-.6-4.700-1.400M12 5c0 1.200 2.200 2.200 5 2.200S22 6.200 22 5M12.200 12.400c.8.8 2.600 1.300 4.800 1.300 2.800 0 5-1 5-2.200"/>',
  hover_tank: '<path class="s" d=" M2.5 14.5c0-1.700 1.300-3 3-3h13c1.700 0 3 1.300 3 3l-2 2.500h-15z"/><path d="M2.500 14.5c0-1.700 1.300-3 3-3h13c1.700 0 3 1.300 3 3l-2 2.500h-15zM7 11.500V9.600C7 8.400 8 7.5 9.200 7.5h3.600c1.200 0 2.200.9 2.200 2.100v1.900M15 9.300h7.5"/><path d="M5 19.500l-1 1.800M9.500 19.500l-.4 1.800M14.5 19.500l.4 1.800M19 19.500l1 1.800"/>',
  amphibious_tank: '<path d="M2 4.5c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="s" d=" M2.500 15.500a3 3 0 0 1 3-3h13a3 3 0 0 1 0 6h-13a3 3 0 0 1-3-3z"/><path d="M5.500 12.500h13a3 3 0 0 1 0 6h-13a3 3 0 0 1 0-6zM7 12.500v-1.600c0-1.200 1-2.100 2.200-2.100h4.100c1.200 0 2.200.9 2.200 2.100v1.600M15.500 10.700H22M9.500 8.800V2.500h2M5 21.500h14"/><circle cx="7" cy="15.500" r=".9"/><circle cx="12" cy="15.500" r=".9"/><circle cx="17" cy="15.500" r=".9"/>',
  radar_vehicle: '<path class="s" d=" M2.500 12.500h19v5h-19z"/><path d="M2.500 17.5v-5h13l3 2h3v3zM8 12.500V9.500"/><path class="s" d=" M3.500 3a6 6 0 0 0 8.500 6.500z"/><path d="M3.500 3a6 6 0 0 0 8.500 6.500zM7.600 6.400L10 4M15.500 3.500a5 5 0 0 1 2 5M18.500 1.800a8.600 8.600 0 0 1 2.600 7.700"/><circle cx="7" cy="18.800" r="2"/><circle cx="17" cy="18.800" r="2"/>',
  jammer_vehicle: '<path class="s" d=" M2.500 12.500h19v5h-19z"/><path d="M2.500 17.5v-5h13l3 2h3v3zM9 12.500V7"/><path d="M5.800 8a4.400 4.400 0 0 1 0-5.500M12.200 8a4.400 4.400 0 0 0 0-5.500M15 10a8 8 0 0 0 0-9M4 1.500l12.500 8.500"/><circle class="f" cx="9" cy="5.400" r="1.500"/><circle cx="7" cy="18.800" r="2"/><circle cx="17" cy="18.800" r="2"/>',
  walker: '<path class="s" d=" M6 4.5h12l1.500 5L16 13H8L4.5 9.500z"/><path d="M6 4.5h12l1.500 5L16 13H8L4.5 9.500zM9.500 4.5l1-2.500h3l1 2.500M4.5 8H1M4.5 10H1M19.500 8H23M19.500 10H23"/><path d="M9 13l-3 4 1.500 5M15 13l3 4-1.500 5M4.5 22h5M14.5 22h5"/><circle class="f" cx="12" cy="8.600" r="1.600"/>',
  land_dreadnought: '<path class="s" d=" M1.500 17.5l1.500-4h18l1.500 4-1.500 3.500H3z"/><path d="M1.500 17.5l1.500-4h18l1.500 4-1.500 3.500H3zM4.5 13.500v-2.500h6v2.500M13 13.500V9h6v4.5M8 11V8.500h4V11M10.500 12H1.500M19 10.500h4M12 9.500h-2M14.5 9V6h3v3M17.5 7H22"/><circle cx="6" cy="17.300" r="1.100"/><circle cx="10" cy="17.300" r="1.100"/><circle cx="14" cy="17.300" r="1.100"/><circle cx="18" cy="17.300" r="1.100"/>',
  sky_fortress: '<path class="s" d=" M1.500 12.500L8 9.500h9l5.500 3L17 15.500H8z"/><path d="M1.500 12.500L8 9.500h9l5.500 3L17 15.500H8zM9 9.500V7h6v2.500M11 7V4.5M13.500 7l5-2.500M9 15.500V18h5v-2.500M11.500 18v2.500M5 17.5v2M19 17.5v2M4 21.500h2M18 21.500h2"/><circle class="f" cx="6.800" cy="12.500" r="1"/><circle class="f" cx="12" cy="12.500" r="1"/><circle class="f" cx="17" cy="12.500" r="1"/>',
  stealth_bomber: '<path class="s" d=" M12 4L23 15.500l-4.5-1-3 3-3.500-2-3.500 2-3-3-4.5 1z"/><path d="M12 4L23 15.500l-4.5-1-3 3-3.500-2-3.500 2-3-3-4.5 1zM10.200 9.200L12 7.400l1.800 1.800-1 3h-1.600z"/>',
  bomber: '<path class="s" d=" M12 1.800c.9 0 1.500 1.200 1.500 2.500v4l9 3v2.400l-9-.6v4.5l3 1.800v1.500L12 20.200l-4.5.7v-1.500l3-1.800v-4.5l-9 .6v-2.400l9-3v-4c0-1.300.6-2.500 1.500-2.500z"/><path d="M12 1.800c.9 0 1.500 1.200 1.500 2.500v4l9 3v2.400l-9-.6v4.5l3 1.800v1.500L12 20.200l-4.5.7v-1.500l3-1.800v-4.5l-9 .6v-2.400l9-3v-4c0-1.300.6-2.500 1.500-2.500zM5.500 10v-2M18.500 10V8"/><circle class="f" cx="4" cy="19" r="1.300"/><circle class="f" cx="20" cy="19" r="1.300"/>',
  carrier: '<path class="s" d=" M1.500 11h21l-2.500 6H5z"/><path d="M1.500 11h21l-2.500 6H5zM14.5 11V7h3.500v4M16.300 7V3.500M14.800 4.800h3M4 13.500h8"/><path d="M2 20.5c2-1.5 3.5-1.5 5 0s3.5 1.5 5 0 3.5-1.5 5 0 3.5 1.5 5 0"/><path class="f" d=" M7 4.200l3.600 2.200v1L7.800 6.900v1.300l1 .7v.7L7 9.100l-1.800.5v-.7l1-.7V6.900l-2.800.5v-1z"/>',
  battleship: '<path class="s" d=" M1 14.5h22l-3 5H4z"/><path d="M1 14.5h22l-3 5H4zM9.500 14.5V10h5v4.5M10.800 10V7h2.400v3M12 7V3.500M5 14.5v-2h3.200v2M5.500 12.800L1.500 11M16 14.5v-2h3.200v2M18.700 12.800l4-1.800M10 5h4M7 17h10"/>',
  scout_car: '<path class="s" d=" M2.500 16v-3.500l3-1 2.500-4h6.500l4 4.200 3 1V16z"/><path d="M2.500 16v-3.500l3-1 2.500-4h6.500l4 4.200 3 1V16zM5.500 11.500h13M11.500 7.5v4M10 7.5V5.500h7"/><circle cx="7" cy="17" r="2.500"/><circle cx="17" cy="17" r="2.500"/>',
  flak_bot: '<path class="s" d="M7 11.5h10v4H7z"/><path d="M7 11.5h10v4H7zM9 15.500l-1.500 5.500H5M15 15.500l1.500 5.500H19M8.500 11.500L7 3.500M11 11.500V2.500M13 11.500V2.500M15.500 11.500L17 3.500"/>',
  aa_buggy: '<circle cx="6" cy="18.500" r="2.700"/><circle cx="18" cy="18.500" r="2.700"/><path class="s" d="M3 15l3-2.500h10l5 2.500z"/><path d="M3 15l3-2.500h10l5 2.500zM8.700 18.500h6.600M8 12.500l5.500-10M11 12.500l5.500-10"/>',
  aa_boat: '<path class="s" d="M3 14h18l-2.500 4.5h-13z"/><path d="M3 14h18l-2.500 4.5h-13zM8 14v-3h6v3M9 11L6.500 3M11 11V2.500M13 11l2.500-8M2 21.500c2-1.300 3.500-1.300 5 0s3.500 1.300 5 0 3.500-1.300 5 0 3.500 1.300 5 0"/>',
  aa_turret: '<path class="s" d="M4 21l1.500-4.5h13L20 21z"/><path d="M4 21l1.500-4.5h13L20 21zM8 16.500v-4h8v4M10 12.500L8 3M14 12.500L16 3M8.900 7.300h6.200"/>',
  aa_unit: '<path class="s" d=" M2.500 17a2.500 2.500 0 0 1 2.500-2.500h14a2.500 2.500 0 0 1 0 5H5A2.500 2.500 0 0 1 2.500 17z"/><path d="M5 14.5h14a2.500 2.500 0 0 1 0 5H5a2.500 2.500 0 0 1 0-5zM7 14.5V12h9v2.500M9 12l6-8.500M12 12l6-8.500M7.5 9.500l2.500 1.800"/><path d="M20.500 9.500l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z"/>',
  up: '<path d="M12 20V9M6.500 13L12 7.5l5.500 5.500M6 4h12"/>',
  scan: '<path class="s" d="M9.500 5.500l3-3 3 3-3 3z"/><path d="M9.500 5.500l3-3 3 3-3 3zM8 1.500L4.500 5l2.500 2.500M17 9.500l3-3-2.500-2.500M12.500 10L7 20.500M12.500 10L18 20.500"/><path d="M5 20.500c0-1.400 3.300-2.400 7.500-2.400s7.500 1 7.500 2.400-3.300 2.200-7.500 2.200S5 21.900 5 20.500z"/>',
  launch: '<path class="s" d=" M12 2c2 1.700 3 4 3 6.500V15H9V8.500C9 6 10 3.700 12 2z"/><path d="M12 2c2 1.700 3 4 3 6.500V15H9V8.500C9 6 10 3.700 12 2zM9 11l-3 3.500V17l3-1.500M15 11l3 3.500V17l-3-1.500M10.500 18v3M13.500 18v3.500M12 17.5V22"/>',
  rally: '<path d="M5.500 22V3"/><path class="s" d=" M5.500 4h13l-3 4 3 4h-13z"/><path d="M5.500 4h13l-3 4 3 4h-13"/>',
  nuke: '<circle class="s" cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="10"/><circle class="f" cx="12" cy="12" r="1.900"/><path class="f" d="M12 8.800L9.300 4.200a9 9 0 0 1 5.400 0zM9.200 13.600L6.500 18.200A9 9 0 0 1 3.800 13.600zM14.800 13.600h5.400a9 9 0 0 1-2.700 4.600z"/>',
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
  ground: '<circle cx="12" cy="12" r="9"/><path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M7 19h10"/>',
  ground: '<circle cx="12" cy="12" r="9"/><path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M7 19h10"/>',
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
  power: '<path d="M12 2.5V12M7 5.6a8.2 8.2 0 1 0 10 0"/>',
  assist: '<circle class="s" cx="7" cy="8" r="3.6"/><circle cx="7" cy="8" r="3.6"/><path d="M1.8 20c.4-3.6 2.5-5.6 5.2-5.6 1.7 0 3.2.8 4.1 2.2M14 7h7.5M18 3.500v7M13.500 20h7.5M18 16.500l3.500 3.500-3.500 3.500"/>',
  upgrading: '<path d="M4 12.500l8-7 8 7M4 20l8-7 8 7" style="stroke-width:3"/>',
  star: '<path class="f" d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>'
};

// engineers show what they are plus a wrench; every tier-4 or advanced twin keeps its own drawing above
const withWrench = b => `<g transform="translate(-.5 -1) scale(.8)">${I[b]}</g><g transform="translate(11.800 11.800) scale(.52)" style="stroke-width:3">${I.builder}</g>`;
const BARS = '<path d="M3 4.500h7M3 7.500h7" style="stroke-width:2"/>'; // tier 2 twin
Object.assign(I, {
  patrol_seaplane: '<path class="s" d="M2 8.500h20v2.600H2z"/><path d="M2 8.500h20v2.600H2zM10.600 3.500h2.800v13h-2.800zM9 16.500h6v2H9zM6 12.500v7.500M18 12.500v7.500M4.800 13.500l1.200-2 1.200 2v6.500H4.800zM16.800 13.500l1.200-2 1.200 2v6.500h-2.400z"/>',
  torpedo_seaplane: '<path class="s" d="M12 2l1.600 5.500L22 10v2.500l-8.400-.8L13 17l3 2v1.500H8V19l3-2-.6-5.300-8.400.8V10l8.400-2.500z"/><path d="M12 2l1.600 5.500L22 10v2.500l-8.400-.8L13 17l3 2v1.500H8V19l3-2-.6-5.300-8.400.8V10l8.400-2.500zM7 14v7M17 14v7"/><path class="f" d="M6 14.500h2v5H6zM16 14.500h2v5h-2z"/>',
  flying_boat: '<path class="s" d="M3 13h15l4-4v5l-3.500 4.500H7z"/><path d="M3 13h15l4-4v5l-3.500 4.500H7zM2 7.500h14v2H2zM8 9.500V13M12 9.500V13M4.500 5.500v2M9 5.500v2M13.500 5.500v2"/><path d="M2 21.500c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1"/>',
  air_pad: '<path class="s" d="M4 4h16v16H4z"/><path d="M4 4h16v16H4zM12 4v3M12 17v3M4 12h3M17 12h3"/><path class="f" d="M10.800 8h2.400v2.800H16v2.400h-2.800V16h-2.400v-2.800H8v-2.400h2.800z"/>',
  form: '<path d="M9.500 5h5v4h-5zM3.500 14h5v4h-5zM15.500 14h5v4h-5z"/>', form_line: '<path class="f" d="M2.500 12h4v4h-4zM10 12h4v4h-4zM17.500 12h4v4h-4z"/><path d="M4.500 7h15"/>', form_column: '<path class="f" d="M10 3h4v4h-4zM10 10h4v4h-4zM10 17h4v4h-4z"/>', form_wedge: '<path class="f" d="M10 4h4v4h-4zM6 10h4v4H6zM14 10h4v4h-4zM2 16h4v4H2zM18 16h4v4h-4z"/>', form_box: '<path class="f" d="M4 4h4v4H4zM16 4h4v4h-4zM4 16h4v4H4zM16 16h4v4h-4z"/>',
  land: '<path d="M3 20h18M12 3v11M7.500 9.800L12 14.300l4.500-4.500"/>', perch: '<path d="M3 20h18M5 15l14-2M9 14.500L7 8l9 5.500"/>', circling: '<path d="M19.500 12a7.500 7.500 0 1 1-2.700-5.800M17 2.500v4h-4"/>', builder_bot: withWrench('bot'), builder_vehicle: withWrench('tank'), builder_plane: withWrench('plane'), builder_boat: withWrench('ship'), builder_sub: withWrench('sub'), hunter_sub: '<path class="s" d="M2 13c0-1.900 4-3 10-3 5 0 9 1.300 10 3-1 1.700-5 3-10 3-6 0-10-1.100-10-3z"/><path d="M2 13c0-1.900 4-3 10-3 5 0 9 1.300 10 3-1 1.700-5 3-10 3-6 0-10-1.100-10-3zM8 10l1-3h3l1 3M2 9.500v7M12 20h9M18.500 18l2.500 2-2.500 2"/>',
  artillery_ship: '<path class="s" d="M2 14h20l-3 5H5z"/><path d="M2 14h20l-3 5H5zM8 14v-3.500h6V14M12 10.500L21.500 3M13.500 11.500L22.500 4.800M4 14v-4h2.500v4"/>', nuclear_sub: '<path class="s" d="M2 15c0-2.500 4-4 10-4s10 1.500 10 4-4 4-10 4-10-1.500-10-4z"/><path d="M2 15c0-2.500 4-4 10-4s10 1.500 10 4-4 4-10 4-10-1.500-10-4zM4.500 12V9h3v2.300M12.500 11V5l1.700-2.800L16 5v6"/><path class="f" d="M12.500 5l1.700-2.800L16 5z"/>', adv_builder_boat: withWrench('ship') + BARS, adv_builder_sub: withWrench('sub') + BARS});
export const ICON_NAMES = Object.keys(I);

// Category + icon lookup for roster ids (SPEC.md). Unknown ids fall back sensibly.
const BUILD_CAT = {
  air_pad: 'def',
  metal_extractor: 'eco', adv_metal_extractor: 'eco', metal_maker: 'eco', solar_tracker: 'eco', wind_turbine: 'eco', tidal_generator: 'eco',
  geothermal_plant: 'eco', fusion_reactor: 'eco', adv_fusion: 'eco', energy_storage: 'eco', metal_storage: 'eco',
  mg_turret: 'def', cannon_turret: 'def', missile_turret: 'def', aa_turret: 'def', heavy_cannon_turret: 'def', mortar_battery: 'def', flak_battery: 'def', long_aa: 'def',
  long_cannon: 'def', depth_cannon: 'def', heavy_depth_cannon: 'def', plasma_artillery: 'def', missile_silo: 'def', torpedo_launcher: 'def',
  gatling_tower: 'def', wall_segment: 'def', naval_mine_field: 'def', laser_turret: 'def', coastal_gun: 'def', shield_generator: 'def', anti_missile: 'def',
  rail_artillery: 'def', rapid_howitzer: 'def', continental_cannon: 'def', lone_howitzer: 'def', farreach_cannon: 'def', highspan_cannon: 'def', worldspan_cannon: 'def', cataclysm_cannon: 'def', apex_turret: 'def', doomsday_silo: 'def',
  apex_extractor: 'eco', adv_metal_maker: 'eco', adv_solar: 'eco', adv_wind_turbine: 'eco', apex_reactor: 'eco', adv_energy_storage: 'eco', adv_metal_storage: 'eco',
  radar_tower: 'sen', sonar_station: 'sen', coastal_sonar: 'sen', advanced_radar: 'sen', satellite_uplink: 'sen',
  sonar_buoy: 'sen', advanced_sonar: 'sen', radar_jammer: 'sen', deep_sonar_array: 'sen', long_range_radar: 'sen', orbital_network: 'sen'
};
const UNIT_ID = /^commander|builder_|_bot$|^titan$|_vehicle$|_car$|_buggy$|_tank$|^(rocket|siege|march)_artillery$|_walker$|dreadnought|fighter$|bomber$|_plane$|gunship$|seaplane$|fortress$|_boat$|destroyer|cruiser|battleship|_sub$|carrier|flagship|_ship$/;
export function catOf(id = '') {
  if (BUILD_CAT[id]) return BUILD_CAT[id];
  if (UNIT_ID.test(id)) return 'fac'; // units are made in factories
  if (/^(bot_lab|tank_factory|airfield|sub_yard|naval_platform|seaplane_base)/.test(id)) return 'fac';
  if (/radar|sonar|satellite|jammer|sensor|listening/.test(id)) return 'sen';
  if (/turret|cannon|artillery|battery|silo|launcher|wall|tower|gun|mine|missile|shield/.test(id)) return 'def';
  if (/radar|sonar|satellite|jammer|sensor/.test(id)) return 'sen';
  if (/fac|lab|yard|field|platform/.test(id)) return 'fac';
  return 'eco';
}
const UNIT_ICON = {heavy_hover_tank: 'hover_tank', heavy_amphibious_tank: 'amphibious_tank', apex_walker: 'walker', titan: 'walker', heavy_bomber: 'bomber', flagship: 'battleship', aa_vehicle: 'aa_unit', carrier: 'carrier', apex_sub: 'sub', heavy_sub: 'sub'};
export function iconFor(id = '') {
  if (I[id]) return id;
  const base = id.replace(/_t[1234]$/, '');
  if (I[base]) return base;
  if (/commander/.test(id)) return 'commander';
  if (UNIT_ICON[id]) return UNIT_ICON[id];
  { const m = /builder_(bot|vehicle|plane|boat|sub)$/.exec(id); if (m) return 'builder_' + m[1]; }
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
