/* Public hotkeys and cross-panel interface. See Local/Ascension/level-ui.js. */
const Galaxy = {
  open: false,
  ARM_ICO: {fighter:'&#9876;',ranger:'&#10138;',mage:'&#10023;',rogue:'&#9790;',paladin:'&#10016;',cleric:'&#10037;'},
  toggle(on) { Level.atlas?.show((on ?? !this.open) ? 'galaxy' : null); },
  onProg() { if(this.open) Level.atlas?.refresh(); },
  state() { return Level.p ? SH.starState(Level.p) : null; },
  block(id) { return Level.p ? SH.starBlock(Level.p,id) : 'Not ready'; }
};
