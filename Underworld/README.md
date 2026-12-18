# Sunder Underworld

Double-click **Play-Sunder-Underworld.cmd** in the project folder. It starts a separate, offline desktop experiment. The original launcher and its worlds are independent.

## First expedition

The dwarf starts at a prospector's camp facing north. Take a step toward the ridge with **W**. Aim at the copper on your left or the tin on your right. Left-click to knock one highlighted piece loose, then press **F** to pick it up. The gold ring marks where it landed. Press **I** to see what you collected. The practice pick can work any deposit.

Face the ridge and hold the left mouse button as you advance. Tool **1** keeps the tunnel level. Watch for ore exposed in the walls. As you break through, the camera pulls back to show the connected gallery and side passages. Place a torch and explore, or keep digging north for a second way to the surface. The wheel still controls zoom and **Tab** locks the cutaway on.

Press **M** to inspect the mine. The left map cuts horizontally through the explored terrain. Scroll to inspect another elevation. Moving the pointer over the plan shifts the vertical slice on the right. Both views use the same camp elevation of 0 m. On the main screen, depth measures how far you are beneath the original local surface.

## Controls

| Input | Action |
| --- | --- |
| WASD · Shift · Space | Walk, sprint, jump |
| Mouse · wheel | Aim, zoom |
| Q / E | Turn the camera |
| 1 / 2 / 3 | Cut a level, descending or rising passage into rock |
| 4 | Sculpt a smaller hole in nearby ground or a wall |
| Left mouse | Swing the pick, hold to repeat |
| F | Collect the nearest loose ore within reach |
| I | Open or close the ore satchel |
| Right mouse | Backfill a nearby surface, with free material in this test |
| Ctrl + Z | Undo the most recent excavation or backfill |
| T | Put a torch down or collect a nearby one |
| Tab | Switch between automatic and locked cutaway |
| M | Open or close the survey |
| R | Return to camp without undoing edits |
| H · F11 | Toggle the interface or full screen |
| Esc | Pause, change miner, toggle sound, start another ridge or save and quit |

## Survey files

The desktop app creates **UnderworldData** beside the project folders. **ridge.json** contains the active seed, edits, discovered chambers, survey trail, torches, ore pieces and last supported position. It is saved after terrain changes, ore strikes and pickups, periodically during travel and when closing. **New ridge** asks twice and archives the current survey under its seed and a timestamp before starting a fresh one. With the experiment closed, copy the whole folder for a backup.

Undo affects terrain only. Loose pieces and collected ore survive undo and reloading. Existing surveys retain their excavation history and start with an empty satchel. The satchel is independent of your main character's inventory.

The playable survey extends 31 m in each direction from the map center. Bedrock begins at elevation -23.5 m. The starting gallery stays north of camp. A world seed varies the rock, individual ore deposits, deeper chambers, connecting tunnels and scenery. Thirteen chambers are connected by 31 passage segments.

This is a single-player excavation test. It reuses the playable character models, skeleton, camera and foot placement. A new movement solver handles solid walls, ceilings, steps, jumps and stacked floors. The 12 miner appearances share one collision size. Camp props are decorative. Multiplayer replication, load-bearing supports, flooding and underground settlements are outside this build.
