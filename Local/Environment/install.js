// Town.build runs before the desktop window is ready. Subsequent islands are
// generated on join. Keep additions in the same lifetime as the base town.
const places = new Set();
function register(place) {
  if (!place || places.has(place)) return;
  places.add(place);
  Paving.town(place);
  Masonry.town(place);
  const style=Districts[place.id];
  Houses.town(place, style);
  Gateworks.town(place,style);
  Inlay.town(place,style);
  Landmarks.town(place,style);
}
const syncIsle = Town.syncIsle;
Town.syncIsle = function(seed) {
  if (seed === this.isleSeed) return syncIsle.apply(this, arguments);
  const previous = FORTS_C.find(f => f.id === 'isle');
  if (previous) {
    Landmarks.remove(previous);
    Gateworks.remove(previous);
    Inlay.remove(previous);
    Paving.remove(previous);
    Houses.remove(previous);
    places.delete(previous);
  }
  const result = syncIsle.apply(this, arguments);
  const next = FORTS_C.find(f => f.id === 'isle');
  if (next && this.built) {
    const n = scene.children.length;
    register(next);
    this.isleObjs.push(...scene.children.slice(n));
  }
  return result;
};
for (const place of [TOWN, ...FORTS_C]) register(place);
// Install the environment once, independent of old comparison preferences.
const marineSystems=[OceanSurface,Buoyancy,DeckCrew,Sailmaker,Coasts,Reefs,Spindrift];
for(const system of [Inlay,Landmarks,Watercourse,Roads,TrailSites,...marineSystems]){
  system.enable(true);
}
renderer.shadowMap.needsUpdate=true;
function resetOcean(){for(const system of marineSystems)system.reset?.()}
function prepare(){
  Strongholds.update();
  Wildlife.update();
  OceanSurface.update();
  Coasts.update();
  Reefs.update();
  Spindrift.update();
  Roads.update();
  Riverbanks.update();
  TrailSites.update();
  Gateworks.update();
  Landmarks.update();
}
// Lighting prepares the environment before its temporary rain materials.
// A standalone renderer has no lighting hook.
const priorDraw=renderWorld;
renderWorld=function(){
  if(!globalThis.PlayLighting)prepare();
  if(globalThis.PlayHD)return priorDraw();
  try{DeckCrew.begin();return priorDraw()}
  finally{DeckCrew.end()}
};
globalThis.PlayEnvironment = Object.freeze({resetOcean,prepare,
  structureRoot:Strongholds.structureRoot,refreshRoof:Strongholds.refresh,
  resetStrongholds:Strongholds.reset,hit:Strongholds.hit,fortStatus:Strongholds.status,
  resetWildlife:Wildlife.reset,wildStatus:Wildlife.status,animalFrame:Wildlife.frame,dressCarcass:Wildlife.dressCarcass,
  reef:Reefs,crew:DeckCrew,routes:SH.trails.routes,weather:Roads.weather,
  status:()=>({enabled:true,paving:true,houses:true,rivers:true,settlements:true,trails:true,
    ocean:true,strongholds:true,wildlife:true,places:places.size,streets:Paving.count()})});
