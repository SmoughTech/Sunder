'use strict';
// Four ordered spells per school. Keep effects and descriptions together so the
// inventory, grimoire, Galaxy and the authoritative combat rules use one record.
function installLexicon(S){
 const groups=S.lexicon=[];
 const cast=(name,mana,cd,target,desc,effects,id)=>({name,mana,cd,target,desc,...effects,...(id?{id}:{})});
 function school(name,race,biome,color,glyph,...spells){
   const id=name.toLowerCase().replace(/ /g,'');
   if(spells.length!==4)throw new Error('Expected four spells for '+name);
   groups.push({id,name,race:race==='faith'?null:race,cleric:race==='faith',biome,color,glyph,spells});
 }
 const s=cast;
 school('Command','human','meadow','#eac377','♜',
   s('Halt',6,5,'enemy','Strike for 8 and slow an enemy by 60% for 2s.',{dmg:8,slow:.6,dur:2}),
   s('Edict',13,12,'enemy','Silence one foe for 4s.',{silence:1,dur:4}),
   s('Stand Aside',22,16,'area','Break a formation with 20 damage and a strong push.',{dmg:20,r:5,push:9}),
   s('Royal Decree',40,42,'enemy','Turn a susceptible foe against its allies for 10s.',{charm:1,dur:10}));
 school('Glamour','elf','fae','#a3e5c1','✧',
   s('Glimmer',5,4,'enemy','Dazzle for 10 damage and briefly reveal your target.',{dmg:10,reveal:1,dur:5}),
   s('Silken Veil',14,20,'self','Gain 25% evasion for 8s.',{mods:{evade:.25},dur:8}),
   s('Beguiling Light',24,24,'enemy','Charm one susceptible target for 6s.',{charm:1,dur:6}),
   s('Court of Mirrors',37,41,'area','Bewitch nearby foes for 4s in a 4 m circle.',{charm:1,r:4,dur:4}));
 school('Runecraft','dwarf','taiga','#eda974','ᚱ',
   s('Etch',6,3,'enemy','Carve a rune for 13 damage.',{dmg:13}),
   s('Iron Script',16,20,'self','Reduce incoming damage by 22% for 10s.',{mods:{res:.22},dur:10}),
   s('Rune of Binding',24,20,'area','Root enemies in ice for 2s and inflict 15 damage.',{freeze:1,dmg:15,dur:2}),
   s('Seal of the Forge',42,46,'zone','A 5 m seal burns foes for 9 damage each second for 7s.',{r:5,dur:7,dmg:9}));
 school('Blood Rites','orc','badlands','#f28876','⚔',
   s('Gore',5,4,'enemy','Deal 12 damage and take half back as health.',{dmg:12,lifesteal:.5}),
   s('Battle Trance',15,17,'self','Strike 24% faster for 8s.',{mods:{atk:.24},dur:8}),
   s('Rite of Teeth',25,23,'self','Gain 25% melee damage and 20% leech for 9s.',{mods:{melee:.25,leech:.2},dur:9}),
   s('War Feast',39,40,'area','Rip 35 health from nearby enemies, healing for 40% of damage dealt.',{dmg:35,lifesteal:.4,r:4}));
 school('Hexcraft','goblin','swamp','#c8d970','☽',
   s('Prickle',6,4,'enemy','Inflict 6 damage and 3 poison per second for 3s.',{dmg:6,poison:3,dur:3}),
   s('Bad Penny',13,12,'enemy','Strip enchantments and inflict 11 damage.',{dispel:1,dmg:11}),
   s('Crooked Tongue',21,23,'enemy','Silence and slow an enemy by 45% for 6s.',{silence:1,slow:.45,dur:6}),
   s('Black Kettle',37,39,'zone','A bubbling cauldron deals 10 damage per second for 6s.',{dmg:10,r:4,dur:6}));
 school('Fortune','halfling','plains','#f8d574','✤',
   s('Near Miss',5,12,'self','Gain 18% evasion for 6s.',{mods:{evade:.18},dur:6}),
   s('Lucky Find',16,62,'self','Make one extra loot roll on your next eligible kill within 45s.',{lucky:1,dur:45}),
   s('Loaded Dice',25,28,'self','Gain 22% damage and 15% evasion for 10s.',{mods:{dmg:.22,evade:.15},dur:10}),
   s('Second Chance',37,60,'self','Cleanse yourself and recover 45% of your health.',{cleanse:1,healPct:.45}));
 school('Geomancy','giant','badlands','#deac7b','△',
   s('Scree',7,4,'enemy','Strike for 13 and shove your target back.',{dmg:13,push:4}),
   s('Slate Skin',16,20,'self','Brace for 9s with 18% resistance and 50% knockdown resistance.',{mods:{res:.18,kdres:.5},dur:9}),
   s('Fault Line',22,17,'area','Deal 23 damage and slow foes by 50% for 4s.',{dmg:23,slow:.5,dur:4}),
   s('Mountain Heart',45,45,'area','Deal 41 damage and petrify nearby enemies for 2s.',{dmg:41,petrify:1,dur:2,r:5}));
 school('Skycalling','centaur','plains','#8dd7ef','↟',
   s('Gust',6,4,'enemy','Deal 9 damage and push a foe out of reach.',{dmg:9,push:7}),
   s('Tailwind Ride',14,18,'self','Move 25% faster for 8s.',{mods:{speed:.25},dur:8}),
   s('Air Hammer',22,15,'area','A compressed blast hits for 26 and scatters enemies.',{dmg:26,push:6}),
   s('Squall',38,35,'zone','Winds lash a 6 m area for 8 damage each second for 7s.',{r:6,dmg:8,dur:7}));
 school('Venomcraft','reptilian','swamp','#a6dc66','⋔',
   s('Adder Spit',6,5,'enemy','Poison an enemy for 4 damage each second for 4s.',{poison:4,dur:4}),
   s('Antivenin',12,18,'self','Cleanse yourself and recover 15 health.',{cleanse:1,heal:15}),
   s('Paralytic',22,21,'enemy','Slow by 85% and poison for 6 per second for 5s.',{slow:.85,poison:6,dur:5}),
   s('Serpent Bloom',41,36,'area','Splash foes with 10 poison per second for 6s.',{poison:10,dur:6,r:5}));
 school('Mire','frogfolk','swamp','#70e2bc','≋',
   s('Mud Shot',5,4,'enemy','Deal 9 damage, slowing by 45% for 3s.',{slow:.45,dmg:9,dur:3}),
   s('Bog Breath',12,20,'self','Recover 20 health and 35 stamina.',{heal:20,stamina:35}),
   s('Croaking Guard',24,28,'summon','Call a giant toad for 25s.',{summon:'giant_toad',n:1,dur:25}),
   s('Sinking Fen',38,36,'zone','A 6 m bog slows foes by 55% and deals 6 per second for 8s.',{dmg:6,slow:.55,r:6,dur:8}));
 school('Deepdark','troglodyte','ash','#bbb0e9','◒',
   s('Echo',6,5,'area','Sound the dark for 7 damage and reveal foes for 6s.',{dmg:7,reveal:1,dur:6}),
   s('Cave Breath',15,14,'enemy','Silence a foe for 4s and deal 13 damage.',{silence:1,dmg:13,dur:4}),
   s('Blind Corner',20,17,'blink','Slip to the cursor, up to 11 m.',{range:11}),
   s('Things Below',43,50,'summon','Summon two lurkers from the dark for 30s.',{summon:'lurker',n:2,dur:30}));
 school('Necromancy','undead','ash','#98dcad','☠',
   s('Grave Touch',6,4,'enemy','Drain 11 health, reclaiming 60% as healing.',{dmg:11,lifesteal:.6}),
   s('Raise Bones',17,22,'summon','Raise a skeletal servant for 22s.',{summon:'skeleton',n:1,dur:22}),
   s('Withering Soil',27,25,'zone','Rot the ground for 7 damage per second for 6s.',{dmg:7,dur:6}),
   s('March of the Dead',46,55,'summon','Call three skeletal servants for 35s.',{summon:'skeleton',n:3,dur:35}));
 school('Hemomancy','vampire','taiga','#ef788c','♦',
   s('Blood Thread',5,4,'enemy','Deal 10 damage and drink 80% of it.',{dmg:10,lifesteal:.8}),
   s('Scent of Blood',14,17,'area','Deal 12 and reveal targets within 7 m for 12s.',{r:7,dmg:12,reveal:1,dur:12}),
   s('Scarlet Pulse',25,19,'enemy','Deal 32 damage, restoring an equal amount of health.',{dmg:32,lifesteal:1}),
   s('Crimson Tide',42,50,'area','Drain a 6 m circle for 34, stealing half as health.',{dmg:34,lifesteal:.5,r:6}));
 school('Moonlore','werewolf','forest','#afc6fc','☾',
   s('Silver Claw',5,3,'enemy','A spectral claw strikes for 12.',{dmg:12}),
   s('Hunting Moon',15,20,'self','Gain 20% speed and 12% melee damage for 9s.',{mods:{speed:.2,melee:.12},dur:9}),
   s('Pack Call',25,30,'summon','Call two wolves for 20s.',{summon:'wolf',n:2,dur:20}),
   s('Full Moon',40,55,'self','For 15s gain 35% melee damage, 20% attack speed and 20% leech.',{mods:{melee:.35,atk:.2,leech:.2},dur:15}));
 school('Wishcraft','djinn','tide','#66e6df','✴',
   s('Wish for Breath',5,8,'self','Recover 30 stamina instantly.',{stamina:30}),
   s('Wish for Distance',15,13,'blink','Step to the cursor up to 9 m away.',{range:9}),
   s('Wish for Silence',24,24,'area','Silence enemies in a 5 m circle for 5s.',{silence:1,dur:5,r:5}),
   s('Wish for Life',46,65,'self','Cleanse and recover 55% health and 60 stamina.',{healPct:.55,stamina:60,cleanse:1}));
 school('Swarmcraft','rat-king','meadow','#e7ad8a','♛',
   s('Piper',7,13,'summon','Call a rat to fight beside you for 14s.',{summon:'rat',n:1,dur:14}),
   s('Pestilence',13,13,'enemy','Bite for 9 and spread 5 poison per second for 4s.',{dmg:9,poison:5,dur:4}),
   s('Sewer Court',25,27,'summon','Summon three royal rats for 24s.',{summon:'rat',n:3,dur:24}),
   s('Thousand Teeth',38,34,'zone','A 5 m swarm gnaws for 10 damage per second for 7s.',{dmg:10,dur:7,r:5}));
 school('Silkweaving','arachnid','forest','#d6bfec','✳',
   s('Gossamer',5,5,'enemy','Snare a target with a 70% slow for 3s.',{slow:.7,dur:3}),
   s('Silk Mantle',15,18,'self','Gain 18% resistance and 12% evasion for 8s.',{mods:{res:.18,evade:.12},dur:8}),
   s('Cocoon',22,22,'enemy','Bind one enemy motionless for 4s.',{freeze:1,dur:4}),
   s('Widow Nest',38,38,'zone','A 5 m web slows foes by 70% and deals 7 per second for 7s.',{slow:.7,r:5,dur:7,dmg:7}));
 school('Petrimancy','gorgon','badlands','#9cdbca','◈',
   s('Stone Fleck',6,4,'enemy','A shard hits for 11, slowing by 25% for 3s.',{dmg:11,slow:.25,dur:3}),
   s('Calcify',15,15,'enemy','Petrify a foe for 2s.',{petrify:1,dur:2}),
   s('Marble Aegis',23,27,'self','Gain 32% resistance for 9s.',{mods:{res:.32},dur:9}),
   s('Statue Garden',44,48,'area','Petrify enemies in a 5 m circle for 4s.',{petrify:1,r:5,dur:4}));

 // Lost disciplines have one habitat each. A spell may be found before its book.
 school('Chronomancy',null,'snow','#8ed2e6','⌛',
   s('Lag',6,5,'enemy','Deal 8 and slow a target by 55% for 3s.',{dmg:8,slow:.55,dur:3}),
   s('Borrowed Hour',16,25,'self','Recover cooldowns 25% faster for 10s.',{mods:{cdr:.25},dur:10}),
   s('Stasis',24,26,'enemy','Stop a target for 4s.',{freeze:1,dur:4}),
   s('Still World',48,52,'area','Halt foes in a 6 m circle for 3s.',{freeze:1,dur:3,r:6}));
 school('Spellbreaking',null,'taiga','#ffbba1','⌁',
   s('Unravel',6,6,'enemy','Dispel a foe and deal 8 damage.',{dispel:1,dmg:8}),
   s('Null Tongue',15,16,'enemy','Silence one enemy for 6s.',{silence:1,dur:6}),
   s('Break Circle',26,23,'area','Dispel enemies within 5 m and deal 18 damage.',{dispel:1,dmg:18,r:5}),
   s('Dead Air',43,42,'area','Dispel and silence enemies within 6 m for 7s.',{dispel:1,r:6,silence:1,dur:7}));
 school('Translocation',null,'isle','#c9adff','⟡',
   s('Skip',7,7,'blink','Step up to 5 m toward the cursor.',{range:5}),
   s('Rebuff',14,12,'area','Drive foes away with a powerful push and 14 damage.',{dmg:14,push:11}),
   s('Fold the Road',22,16,'blink','Step up to 15 m toward the cursor.',{range:15}),
   s('Horizon Gate',36,32,'blink','Cross a distance of up to 24 m toward the cursor.',{range:24}));
 school('Transmutation',null,'badlands','#e7cf97','⚗',
   s('Copper Skin',7,12,'self','Gain 14% resistance for 6s.',{mods:{res:.14},dur:6}),
   s('Mercury Blood',16,20,'self','Gain 20% evasion and 20% speed for 6s.',{mods:{evade:.2,speed:.2},dur:6}),
   s('Living Timber',28,33,'summon','Bring a treant to life for 22s.',{summon:'treant',n:1,dur:22}),
   s('Adamant',45,55,'self','For 12s gain 40% resistance and 75% knockdown resistance.',{mods:{res:.4,kdres:.75},dur:12}));
 school('Divination',null,'fae','#edd7ff','◉',
   s('Lantern',6,6,'area','Reveal enemies within 7 m for 8s.',{reveal:1,r:7,dur:8}),
   s('Read the Blade',16,19,'self','Gain 30% evasion for 7s.',{mods:{evade:.3},dur:7}),
   s('Watching Eye',27,30,'summon','Call a watchful wisp for 25s.',{summon:'wisp',n:1,dur:25}),
   s('All Seeing',42,43,'area','Expose and dispel enemies in a 12 m circle for 15s. Deal 24 damage.',{r:12,dmg:24,reveal:1,dispel:1,dur:15}));
 school('Pyromancy',null,'ash','#ff9561','♨',
   s('Ember',6,3,'enemy','Deal 9 damage and burn for 3 per second for 2s.',{dmg:9,burn:3,dur:2}),
   s('Fireball',15,8,'area','Explode for 22 damage in a 3 m circle.',{dmg:22,r:3}),
   s('Firebreak',27,22,'zone','Ignite the ground for 9 damage per second for 6s.',{dmg:9,dur:6,r:4}),
   s('Falling Sun',48,40,'area','A 5 m explosion deals 42 damage and burns for 6 per second for 4s.',{dmg:42,r:5,burn:6,dur:4}));
 school('Cryomancy',null,'snow','#aceafe','❄',
   s('Rime',5,4,'enemy','Deal 10 and slow by 40% for 3s.',{dmg:10,slow:.4,dur:3}),
   s('Ice Lance',14,11,'enemy','Deal 18 damage and freeze a foe for 2s.',{dmg:18,freeze:1,dur:2}),
   s('Whiteout',28,25,'zone','A blizzard deals 6 per second and slows by 60% for 7s.',{r:5,dmg:6,slow:.6,dur:7}),
   s('Deep Winter',42,40,'area','A 5 m burst deals 31 damage and freezes enemies for 3s.',{r:5,dmg:31,freeze:1,dur:3}));
 school('Stormlight',null,'plains','#c0cdff','ϟ',
   s('Spark',6,3,'enemy','Strike for 14 damage.',{dmg:14}),
   s('Thunderhead',16,10,'area','A 4 m crash hits for 20 damage and pushes enemies back.',{dmg:20,push:5}),
   s('Forked Sky',26,18,'area','Strike a 5 m circle for 32 damage.',{r:5,dmg:32}),
   s('Tempest',47,41,'zone','A 6 m storm deals 12 damage per second for 6s.',{r:6,dmg:12,dur:6}));
 school('Eldritch',null,'forest','#de9bea','☷',
   s('Whisper',6,4,'enemy','Inflict 10 damage and a 1s silence.',{dmg:10,silence:1,dur:1}),
   s('Intrusion',18,21,'enemy','Compel a susceptible foe to fight for you for 6s.',{charm:1,dur:6}),
   s('The Witness',28,32,'summon','Call an otherworldly eye for 20s.',{summon:'eye',n:1,dur:20}),
   s('Hollow Choir',46,45,'area','Inflict 33 damage and charm susceptible foes for 4s.',{dmg:33,charm:1,dur:4}));
 school('Deep Magic',null,'sea','#5ccfda','≀',
   s('Brine',6,4,'enemy','Splash for 11 and push your target back.',{dmg:11,push:4}),
   s('Undertow',14,13,'area','Slow foes by 65% for 4s and deal 12 damage.',{dmg:12,slow:.65,dur:4}),
   s('Abyssal Pressure',26,19,'enemy','Deal 38 damage and silence for 3s.',{dmg:38,silence:1,dur:3}),
   s('Drowned Kingdom',45,44,'zone','Flood a 6 m area for 9 damage per second and a 45% slow for 8s.',{dmg:9,r:6,slow:.45,dur:8}));
 // Faith spells come directly from stars. Existing IDs keep Lane loadouts valid.
 school('Mending','faith',null,'#f2dd9d','✚',
   s('Mend',8,4,'ally','Restore 21 health to a friend or yourself.',{heal:21},'mend'),
   s('Holy Light',25,15,'party','Heal your party within 6 m for 25% health.',{healPct:.25,r:6},'holy_light'),
   s('Close Wounds',27,19,'ally','Cleanse one ally and restore 45 health.',{heal:45,cleanse:1}),
   s('Mercy',40,40,'party','Heal 40% health in a 9 m circle.',{healPct:.4,r:9}));
 school('Protection','faith',null,'#add8ec','♢',
   s('Shelter',12,16,'ally','Reduce damage taken by 22% for 9s.',{mods:{res:.22},dur:9}),
   s('Spirit Ward',30,60,'party','Allies within 8 m gain a 30% mana shield and 3 regeneration for 12s.',{mods:{shield:.3,regen:3},r:8,dur:12},'spirit_ward'),
   s('Sanctuary',35,50,'party','Heal 20% health and gain 15% resistance for 8s within 6 m.',{healPct:.2,r:6,dur:8,mods:{res:.15}},'sanctuary'),
   s('Bastion',46,58,'party','Grant allies within 10 m 30% resistance and 50% knockdown resistance for 12s.',{r:10,dur:12,mods:{res:.3,kdres:.5}}));
 school('Blessings','faith',null,'#ffd078','✦',
   s('Vigil',10,15,'party','Restore 30 stamina to allies within 6 m.',{stamina:30,r:6}),
   s('Blessing',25,45,'party','For 15s, allies within 10 m gain 10% damage and 20% stamina and mana recovery.',{mods:{dmg:.1,sta:.2,mana:.2},r:10,dur:15},'blessing'),
   s('Haste',40,60,'party','Grant allies within 10 m 20% cooldown recovery and 10% speed for 10s.',{mods:{speed:.1,cdr:.2},r:10,dur:10},'haste'),
   s('High Mass',45,70,'party','Grant allies within 12 m 20% damage and 15% attack speed for 16s.',{mods:{dmg:.2,atk:.15},r:12,dur:16}));
 school('Restoration','faith',null,'#9fe3c0','❖',
   s('Cleanse',9,8,'ally','Purge harmful effects from one ally.',{cleanse:1}),
   s('Purify',15,25,'party','Cleanse allies within 6 m and restore 10% health.',{healPct:.1,r:6,cleanse:1},'purify'),
   s('Clear Mind',26,30,'party','Restore 30 mana and 35 stamina to nearby allies.',{manaGain:30,stamina:35,r:7}),
   s('Renewal',42,55,'party','Cleanse and grant 5 regeneration for 12s within 9 m.',{cleanse:1,mods:{regen:5},r:9,dur:12}));
 school('Judgment','faith',null,'#ffc783','⚖',
   s('Sacred Flame',15,8,'area','Burn a 2 m circle for 22 holy damage.',{dmg:22,holy:1,r:2},'sacred_flame'),
   s('Censure',18,15,'enemy','Silence for 4s and inflict 19 holy damage.',{dmg:19,holy:1,silence:1,dur:4}),
   s('Divine Wrath',30,25,'area','Blast a 5 m circle for 24 holy damage and push enemies away.',{dmg:24,r:5,holy:1,push:6},'divine_wrath'),
   s('Last Judgment',49,50,'area','Strip enemy boons in a 6 m circle and strike for 44 holy damage.',{holy:1,dispel:1,r:6,dmg:44}));
 school('Miracles','faith',null,'#ffecb7','✹',
   s('Small Wonder',13,24,'ally','Heal 25% of an ally’s health.',{healPct:.25}),
   s('Pilgrim’s Rest',22,38,'party','Restore 25 health, mana and stamina within 7 m.',{heal:25,manaGain:25,stamina:25,r:7}),
   s('Deliverance',36,55,'party','Cleanse, heal 30% and grant 18% evasion for 8s within 9 m.',{healPct:.3,cleanse:1,r:9,dur:8,mods:{evade:.18}}),
   s('Radiant Grace',60,150,'party','Restore 60% health and cleanse every ally within 12 m.',{healPct:.6,cleanse:1,r:12},'miracle'));
 return groups;
}
if(typeof module==='object'&&module.exports)module.exports=installLexicon;

