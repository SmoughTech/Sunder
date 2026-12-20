# Sunder Local · Ascension

This update targets the Windows Sunder Local game, version 0.99.63. The desktop launcher starts both the client and local host. No online server is changed.

## Install and play

1. Close the game and its launcher. If you downloaded the ZIP, extract the entire ZIP to a separate folder.
2. Run **Install-Sunder-Update.cmd** from that folder. The installer finds the existing game under your Documents folder in Codex\2026-12-16\new-chat-2. It checks the original scripts, saves a copy of every changed file and the world in a new Before-Ascension folder, then checks the updated game code. Keep the backup.
3. Open **Play-Sunder-Local.cmd** in the original game folder. Click **Join**. If your account has several characters, choose one to keep playing or start fresh. The others stay archived with their inventories and reserved names. There is no in-game switch after you confirm. An account with a single character goes straight to its returning hero screen.
4. Press **K** or click the XP bar to spend attributes, inspect your build, change prepared spells or open a pack. **J** takes you to the Galaxy. **I** opens your inventory and its deck slot.

Older heroes keep their level and inventory. The new Galaxy refunds the old point allocation and retains a copy of the previous choices in the save. Review your new stars and hotkeys before combat. Old draws become packs. Excess active cards go to inventory or, when full, the merchant bank.

## Cards

Each level awards one sealed pack. Tear it open, then turn over the five cards in any order. Each pack contains a rare or better. Closing or disconnecting resumes the same pack.

All loose cards share one **Loose Cards** slot. Existing cards group automatically when you log in. The number on the stack counts every copy. Click the stack to browse by card type and add or swap cards, or open the deck from its own slot. Moving the last loose copy out frees the slot. Packs can still be collected with a full bag if a stack exists. Otherwise the reward waits until you make room.

- Common, uncommon, rare, epic and legendary cards use 1, 2, 3, 4 and 5 deck points respectively.
- You start with 5 points and gain 1 every 5 levels. Only one copy of a card can be active.
- Only active cards grant effects and survive death. You can bank, sell or trade loose copies by card type. In the trade window, open the stack and click a card to offer one copy or Shift-click to offer every copy of that type.

## Magic and progression

All 18 races start with an innate spell. Craft a wand from a branch and fiber. A staff increases damage and a crystal ball reduces mana use. Old wands can cast any prepared school. With a focus equipped, left-click casts your first slotted spell or your native spell. The action bar shows the keys for your additional slots.

A tome teaches the first spell in its school. You can then study tier II, III and IV scrolls in any order. You already know your native school. Double-click a tome or scroll in your inventory to review it. Learning consumes one copy and prepares the spell if you have enough free Memory. Otherwise you can prepare it later. Unpreparing frees Memory and keeps the spell. Native grants and Faith spells cost no Memory.

The spellbook shows schools in which you know at least one spell. Each school has four tiers. A row of question marks fills each missing tier until you learn the spell. Only known spells count toward totals or appear in search results. The 24 Faith spells come through progression.

The Galaxy has six families and 32 classes. Drag the spiral to rotate or tilt it, Shift-drag or right-drag to pan and scroll to zoom. Select a star to inspect it. Select a family name to focus its arm, or the central sun to visit Heritage. Fit returns to the full view. A Transposition Orb lets you borrow a tier from a different path. Tier five stays exclusive. Heritage uses its own points and offers two Legacy choices per race. Resetting stars and Heritage costs 5 gold plus half your level, rounded down. The separate Lane mode keeps its six kits.

## Development and recovery

- The local host loads the rule modules through Local/Races/server.cjs. Run `node Local/Ascension/build.cjs` from the game folder after changing client sources or shared rules. The generated client ships with this update.
- Run `node checks/cards.cjs`, `node checks/cards-hero.cjs`, `node checks/galaxy.cjs`, `node checks/galaxy-host.cjs`, `node checks/magic.cjs` and `node checks/magic-models.cjs` to test the local rules. The optional `node checks/visual.cjs` needs Playwright and Chrome. These tests use disposable game state.
- Balance values, individual spell effects, class paths and orb placements are initial designs. Summoned rats and skeletons reuse the fox and undead models.
- To restore the pre-update game, close the game, save a separate copy of your current world, and copy the backed-up Local and Sunder folders over the installation. Move Local/Ascension out of the game before rebuilding an older client. Restore the backup world.json to SunderData/world.json only if you wish to revert progress since the update. The local host also keeps a separate world.before-ascension.json snapshot on its first launch with an existing world.
