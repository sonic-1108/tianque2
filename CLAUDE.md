# 天阙 · 散人行 (tianque2) — notes for Claude

A restart of 天阙 (old code: sonic-1108/tianque-assets, branch archive-v1). The owner talks in Chinese: reply in
Chinese, short, no dashes in prose, deploy quickly when asked, say plainly what was not tested.

## The game (owner's design, the 百业 way)
- Start screen: pick 散人 or one of 7 heroes. A hero learns only its five moves (levels 1-10; the 4th from Lv 10,
  the ultimate from Lv 30). A 散人 learns every house's three basic moves (levels 1-5), never an ultimate, and may
  转职 once at Lv 30. Skill points: 3 + 2 per level; levels 1-5 cost 1, 6-10 cost 2. K opens the skill tree.
- Ultimates must be held on R for 0.8 s (ULT_CHARGE); letting go or a hit cancels with nothing spent.
- Open map: village in the middle, bandit dens on three rings (src/game/foes.ts), harder further out, a boss den per ring.
- No sect camps or masters on the map (the owner said no).
- Bodies (owner's rule): only the seven houses (the heroes you can pick) wear the houses' models (berserker, ranger,
  monk, shadowblade, emperor, trader, dixian; wanderer_m is the 散人 player). Everyone else has a Tripo body: bandits
  `foe-*.glb` per kind (FOE_KINDS), ring bosses `boss-*.glb` (RING_BOSS bossModel), the good wanted ones `comp-*.glb`
  (RIVALS model), 乡勇 `ally-militia.glb`, townsfolk and story folk `npc-*.glb` (石伯 npc-elder, 慧明 / 慧觉 npc-monk,
  杏娘 npc-tavern, 张大锤 npc-smith, 韩老三 npc-hunter). Fighting Tripo bodies borrow a house's clips, plan and weapons
  (`BODY_AS` in Rig.tsx) and play only those clips (their own Tripo idle would turn them sideways); 萧承乾 keeps
  emperor.glb (he is of the 天子 line), 伪朝禁军 / 金甲卫 guard.glb. Names still fit the body: check the preview png.
  Facing check: `__T2_OBJ[id]` holds each rig (scratch jprobe.cjs reads shoulder bones).
- Hit feel (owner wants it strong): every basic hit pushes (2.2), the third launches back (8, heavy); hit-stop 0.07 /
  0.12 s; a kill by the player adds `sim.slowmo`; struck bodies flash white and jolt back (Rig `hitAt`); the camera
  shakes and nudges along the blow (`juice.push`). Swings face the foe on the camera line, else anyone within 3.2 m.
- Difficulty (owner's rule): the men stay easy (x0.82 damage, x0.85 life); bosses can be hard. Bosses past ring 0
  ignore light hits (only heavy ones stagger); 雷彪 (ring 0) is softened and still reels.
- Collision knows height (world.ts): over a building's top nothing pushes (flying, gliding), tops are floors
  (`buildingFloor`, sim `floorAt(x, z, y)`), a box whose top is within `STEP_UP` (0.6) of your feet is a step.
  Open things block only by posts (pavilions `PAVILION_POSTS`, porches, sheds). Each place's solid parts are
  `PLACE_PARTS` (places.ts) and must match what Places.tsx draws; 天阙's terrace + stairs are in `TQ_PARTS`.
  Check with a headless walk (drop on a roof, glide over a house, up 天阙's stairs, into a pavilion).
- M opens the full map (`ui/BigMap.tsx`: dens with names and levels, grey once cleared, places, quest star, you).
- Built shapes wear painted patterns (`render/surfaces.ts`: boards, cut stone, plaster, tiles, thatch, bark, sampled
  in world space from three sides, a shade per piece) so nothing reads as plain plastic; new materials get a
  `SURFACE` entry.
- Roofs (`Builder.roof`): curved hip roofs, steep under the ridge, easing flat to the eaves, corners swept up.
- Tripo: `.github/workflows/tripo.yml` makes a model from a prompt (`gh workflow run tripo.yml -f name=x -f prompt=...`)
  with the owner's repo secret TRIPO_API_KEY (never ask for it or print it) and pushes it to the `tripo-models`
  branch (`models/<name>.glb` + preview png). Review it there, then copy into public/props.
- View: camera far 2000, fog 240 to 1500 (the rim and 天阙 show from the village). Worked stone and props glow a
  little of their own colour (`LIFT` in build.tsx, `render/propLook.ts`) so arches never read black.
- Places (`src/game/places.ts`, drawn by `render/Places.tsx`): beyond the village fence 张记铁铺, 杏花酒肆, 土地庙; a
  驿站 on every road (inn, two house.glb, fenced yard, 驿 on the minimap). `FOLK`: unarmed, unhurtable villagers and
  travellers who stand or stroll (`walk`), talk on F; innkeepers and 杏娘 heal (`heal`). Yards are levelled in rawHeight.
- 天阙古道 (`render/Gudao.tsx`, `GD_*` / `roadFrame` / `onGudao` in layout.ts): the last climb of road 4, tilted
  flagstones, a stone arch (天阙 board) and stele at its foot, stone lanterns, 望阙台 terrace with a pavilion.
- The story (`src/game/quests.ts`, the owner asked for one): 序章 青石村, 第一章 山雨欲来, 第二章 七家散落, 第三章 雪线之下,
  终章 天阙. You are the lost child of 天阙's keeper; ring bosses 雷彪, 玄阴真人, 无面; the last boss 伪帝 · 萧承乾 waits on
  天阙, a palace on a cliff mesa at the end of road 4 (`TQ_*` in layout.ts, mesa in world.ts rawHeight, footprints
  `TQ_PARTS` / `tqWall`, drawn by `render/Tianque.tsx`). Chapter cards (`ChapterCard` in ui/Dialog.tsx) open each chapter;
  headless tests set `__T2_NOCARD`. Story 3 added quests marked `v3` (story 2 saves keep their place via `fromStory2`;
  older ones restart the quest line, keeping level). Goals also `visit` (reach a spot) and `folk` (talk to one of FOLK);
  `direct` quests start without going back to the elder, `auto` ones hand themselves in and show `done` as a story card
  (`sim.note`, `NoteCard`). Story places: 断剑冢 (beside road 2, ring 1: find the sword's other half, 铁匠 reforges it,
  `relics: ['sword']` = +10% damage) and 守阙人之墓 (by the 古道 arch); 秀兰, 铁匠, 杏娘 have story talks; 尾声 card at the end.

- Interiors (`src/game/interiors.ts`, drawn by `render/Interiors.tsx`): 16 rooms (7 village houses, 酒肆, 7 inns, 土地庙)
  entered by F at the door; rooms sit off map at x/z >= 3300, only the current one is drawn, walls and furniture are
  BUILDINGS. `ROOM_FOLK` live inside (`ALL_FOLK`). Test: scratch rooms.mts style headless walk through every door.
- Tripo props (`src/game/props.ts`, sizes from `propdims.json`, rerun `npx tsx tools/propdims.mts` after adding a glb):
  new Tripo models face +x and are centred, `fit()` gives scale, turn, lift, footprint. 青石集 market (10 stalls on road 0,
  teahouse at its end), watermill on the river, den tents and watchtowers (`DECOR`), village houses, gate, pavilions, well.
- Townsfolk models `npc-*.glb` (Tripo, rigged on Mixamo bones, own `idle` + `walk` clips, face +x: Rig turns them and
  uses `TOWN_PLAN`; heights in `SPEAKER_H`, render/Calls.tsx). Market keepers (`KEEPERS` in places.ts) and strollers;
  `cry` lines float over heads as paper slips (render/Calls.tsx). 清风茶楼 has a room (storyteller, tea tables).
- Animals (`src/game/animals.ts`, drawn by `render/Animals.tsx`): deer herds bolt together, rabbits, foxes flee, boars
  warn then charge (`sim.gore`, 9% life, never kills), oxen by the fence, the village dog follows you in the village.
  Only beasts within 150 m think. Tripo quadrupeds carry one walk clip; facing is worked out from head and tail bones.

- World clock and weather (`src/game/clock.ts`): a day is 15 min (`DAY_S`, owner's choice), a season 2 days (half an hour), a year 8 days, three solar terms a day, the era 承乾 (the year
  counts up from 三年); solar terms, festivals (`FESTIVALS` by day of year), weather spells picked per season (clear,
  cloudy, rain, storm, fog, snow; winter rain falls as snow), ground `wet` and lying `snow`. Saved in localStorage
  `tq2_world_v1`. Drawn by `render/Climate.tsx` (sun arc, moon and stars, cloud shell, fog, lightning, rain / snow /
  petals / leaves / fireflies round the camera) through shared uniforms in `render/season.ts` (`SEASON_U`, `withSnow`
  on Builder materials, props, trees, rocks; ground, grass and leaves have their own season blends in Terrain.tsx).
  The HUD shows date, watch and weather over the minimap. Test a moment: set `__T2.worldT` and `__T2.weather`.

- 永安城 · 朝廷 (`src/game/court.ts`, frame `ctWorld`, at the end of road 1, r 835): walls, the great gate (open
  between its piers: `posts` rows), 金銮殿 (a room: the empty dragon throne on its dais), drum tower, six ministries,
  lions, banners, the street 关厢 outside; paving and lanterns in World.tsx `buildCourt`; people in places.ts `COURT`.
  The plain is levelled in rawHeight (`CT_PAD`). Map props load when the camera comes near and hide past 320 / 720 m.
- More beasts: hens in the village, cranes in the palace yard, a horse at every waystation. 渔翁 by the river (`FISH_SPOT`).

- Folk lives (`src/game/life.ts`): a folk with `life` (stall, stroll, street, court, woodcutter, watchman, fisher) keeps
  hours: `planFor` says where (spot, evening spot, home door, nearest shelter in rain or snow) and what (`act`, shown
  in the talk hint and dialog); at home they're `away` (hidden, not talked to). Sim `live()` walks them there (a
  sidestep when blocked; out of the player's sight they're simply there; a trip over 50 s snaps when nobody's near).
  Festivals change hours (元宵 keeps the market open at night). `MORE` (places.ts) adds villagers, the 戏班 and a market crowd; `TRAVEL` folk
  have life `road` and a `route` of two road points: they walk legs by day and lodge at the nearest inn at night. Story folk (秀兰, 铁匠, 杏娘, healers, guards) have no
  life, so quests can always find them. Folk also remark on weather, season, festival and your deeds (`worldRemark`).
- 江湖志 (J): `sim.chronicle` writes the seasons, festivals, first snow, storms, chapters, bosses beaten and level
  milestones with their dates; saved with the world clock. Festival dressing in render/Festive.tsx (lanterns, fireworks).

- 玩法 (data in `src/game/economy.ts`, logic in `src/game/play.ts`, panels in `ui/Games.tsx`, map things in
  `render/Play.tsx`): 铜钱 (`progress.coins`, from kills, quests, games), `bag`, `done` flags, `titles` (名号). Stalls
  sell (`SHOPS`; food eaten at once, `whet` a 3 min damage boost, lantern and thrush are kept tools), buyers take fish
  and herbs (`BUYERS`), 委托 (`WANTS`: give a folk what they wish for; notice boards `BOARDS` list them). Things to
  touch (`touchable`): catch a hen, pick 血参 (glow red, back after a day), ride the waystation horse (x2.3, no
  fighting from the saddle), the drum tower. Games: fishing (渔翁), riddles (书摊, once a day; 灯笼匠 at 元宵), dice
  (钱八), 投壶 (茶博士), exam (礼部主事, once a year), cases at the drum (击鼓老汉, `CASES`), 朝议 in 金銮殿 (丞相,
  mornings: a `POLICY` stands three days: prices, bandit strength, horse speed), 演武 with 霍铮 (three bouts of the
  benched `sparPool` guards, they pull their blows). Keys: B bag, H 金疮药. Test: scratch play.mts.

- 冲突 (`src/game/conflict.ts`, drawn by `render/War.tsx`): `war.dread` 伪朝声势 (0 to 100, starts 15, +5 a day,
  shifted by 朝议 `POLICY_DREAD`, -4 a routed patrol, -7 a razed checkpoint, -6 / +8 a raid won / lost, -15 a ring
  boss). Tiers: 20 patrols of three march the post roads, 40 checkpoints (关卡, three men and a 校尉 across a road at
  r 330), 60 天阙税 (prices x1.2), 80 the dark. Every third night (`raidNight`) raiders warn at dusk and fall on
  青石村 at 21:00 in three waves; unopposed raiders at the house doors burn the village (bar on the HUD); won:
  next day a feast (half price) and a title; lost: the stalls stay shut a day. Folk run indoors during a raid.
  The men come from benched pools (`makePools`, `mode` patrol / post / raid / hunt in the bandit AI). Test: scratch war.mts.
- 追杀 (owner: something must come for you): out on the land (not the village, the court plain, a room) a band of
  three runs at you from behind every five to eight minutes (owner 2026-12: far too often before; `HUNT_GAP`; a little
  faster at night and as 声势 grows, a warning toast six seconds before, never while another fight is on you): 截道的山贼 by day,
  夜行刺客 by night, 金甲卫 from 声势 40. Wipe them for coins; get 140 m away or into the village and they go.
  声势 now starts at 30 (old saves raised to 30 once, `war.v2`), raids every other night (and the first evening).
- 青石村 stockade (`src/game/village.ts`, drawn by `render/Stockade.tsx`): sharpened log wall at `WALL_R` 64 (solid runs
  in `WALL_RUNS`), a gate with two towers and the 青石村 board on every road (`GATE_A`, `GATE_TOWERS`). Inside: the
  houses, the square, 铁铺 / 酒肆 / 土地庙, the fields, and the Tripo yard things `VILLAGE_PROPS` (placed once each
  file is in propdims). 青石集 is outside the east gate (road 0, r 74 to 162). Test: scratch wall.mts.
- Townsfolk style (owner's rule): realistic like the heroes (portraits/), never cartoon. Tripo prompts end with the
  realistic style line and the workflow's `negative` input (cartoon, chibi, stylized, big head ...).

- 江湖 (`src/game/jianghu.ts`, owner asked for all of it): gear `GEAR` forged by 铁匠 · 张大锤 (panel `forge`, worn on
  weapon / armour / charm, changed at the smithy or the home rack `gear`; `gearOf` feeds power, damage taken, life
  `fullHp`, speed, mp, leech); materials 铁料 / 兽皮 / 玄铁 drop from foes (`dropFrom`) and the hunt. 悬赏榜 `RIVALS`: ten
  named wanderers walk their stretch of road (`mode: 'rival'`, elite), on the notice boards and the big map (悬); the five
  good ones join when beaten and become companions (team `ally`, `allyThink`: follow / wait / home, max 2 following, 好感
  from kills and gifts, three story cards at 30 / 60 / 100). Bandits pick the nearest of you and your allies. Village
  growth `VLEVELS` (pts from raids won/lost, posts, patrols, bosses, bounties): new folk with `vlvl`, two 乡勇 militia
  (wanderer_m, hold the gates from level 2), stone wall and gate board 青石城 at level 3 (Stockade). 擂台 at court
  (擂台官 · 包金刚, second day of each season, five bouts, prize 金丝软甲). Seasons: river ice in deep winter (`ICE` in
  world.ts: floorAt and the water shader), firefly glades on summer nights, the hunt with a 猎弓 (from 猎户 · 韩老三,
  F at game in front within 26 m, autumn doubles), seasonal fish. Your house (`HOME` in village.ts, drawn by
  render/Home.tsx, room theme `home`): bought at its sale board for 300, bed sleeps to dawn, rack changes gear.
  Test: scratch jh.mts.
- Story 4 (owner: the main line was dull and the new things went unseen): quests marked `v4` lead you into them:
  张大锤的刀 (a free 精铁刀), 守夜 (goal `raid`: `start: 'raid'` sets `war.force` so raiders come that night),
  断刀客 / 燕子镖 / 游方僧 / 夜行客 / 逃营校尉 (goal `rival`: beat that wanted one, the good ones join), 安家
  (`start: 'home'`: the elder gives you the house), 秋猎 (`start: 'bow'`, goal `hunt`), 百炼 (goal `gear`), 进京 (talk to
  包金刚). Den quests after a ring's first are `direct` + `auto` + `quiet` (no walk back, a toast). Story 3 saves keep
  their place (`fromStory(idx, 3)`). Story cards queue (`sim.pushNote`, `noteQ`). Big map marks 家 猎 擂 铁, 萤 on
  summer nights. Test: scratch flow.mts (walks the quest line), story.mts (lists it).
- Story 5 (owner: ring after ring of dens was dull): most den clearing is `skip` (kept in the list so save numbers
  stay put; the line steps over them), replaced by kinds of mission: escorts (`escort` spec, goal `escort`: he waits
  till you come, walks the road, ducks when foes are near, an ambush halfway via `war.huntT = 0`, falls back to the
  start if he drops; jianghu.ts `startEscort`), rout a patrol (goal `patrol`), raze a checkpoint (goal `post`; conflict
  keeps one of each out while asked). Quest xp x1.6. Story 4 saves map with `fromStory(idx, 4)`. Test: scratch esc.mts.
- `Builder.roof` once moved its dark underside twice (every roof's underside floated at double its x, y, z); fixed.

- 职业 and moves (owner: many slots, more than seven houses, nothing repeated, models at the highest precision):
  the bar is 1 to 9, 0 and R (`BAR_KEYS`, `BAR_R` in progress.ts; old six-slot saves are widened). Every hero has
  `tree` (three basic, the 4th at Lv 10, the ultimate at 30) plus `more` (five, opened at `MORE_LEVELS` 3 / 6 / 14 / 18
  / 24). Eighteen houses: the seven plus 剑客 枪王 拳师 符师 琴师 御兽师 毒宗 弓手 双刀客 气宗 机关师 (`added`). The 145 new
  moves are data in `src/game/moves2.ts`, run by `src/game/kit.ts` (timeline of strikes, shots, zones, buffs, blinks,
  summons; the kit's own state on each fighter: poison / bleed / burn dots, parry, absorb, evade, thorns, a second
  life, marks, sticky charges, orbits, pets; sim hooks kitGuard / kitAfter in hit, kitSwing in attack, kitStep,
  kitSpeed, kitHidden). Pets drawn by render/Summons.tsx (s-wolf, s-hawk, s-puppet, s-turret, the deer). New heroes
  `hero-*.glb` (Tripo quality=max, 2048 textures, full faces; BODY_AS borrows a house's clips); their weapons are
  Tripo props `w-*.glb` (slimmed to ~20k faces) laid in the hand by `heroWeapons` (weapons.ts, each prop's long axis
  found offline by PCA; scratch gt/prof.mjs). Portraits cropped from the Tripo preview. Tripo workflow input
  `quality=max` drops the face cap and asks for detailed geometry. Test: `npx tsx tools/movecheck.ts <ids>` (D=1.8
  puts the dummy close).

- 衣装 (owner: design what the 散人 can wear; `src/game/wardrobe.ts`, panel `Wardrobe` in ui/Games.tsx, C, or 看衣裳 at a
  seller): four slots. 衣装 = a whole outfit, its own Tripo body `wanderer-*.glb` (quality=max, slimmed to ~125k tris,
  borrows wanderer_m's clips and sword through BODY_AS); 头饰 / 披风 / 佩挂 are made in code (`render/outfit.ts`).
  `GARMENTS`: price, sellers (folk with 看衣裳: 苏娘子, 阿秀, 钱八, 钱小二, 韩老三, 老参客, 张大锤, 柳嫂), perks (`warm`: 雪岭 cold
  rises half as fast, snow.ts; `dark`: foes notice you closer at night, sim `seenK`), `hat` / `cape` outfits put your own
  hat / cloak away, `pack` (the starter's bedroll) takes no cloak. `ward(P)` cleans old saves (v2). Rig: `bodyOf` swaps
  the player's body, `dressBody` fits pieces when `wornKey` changes, `stepOutfit` runs the cloak (verlet cloth on
  capsules) and the hangings' swing (substepped). Folk remark on the outfit (`outfitTalk`).
  Fitting (`fit`): in the rest pose saved by `keepRest` at clone. Never `Skeleton.pose()`: a Tripo body's mesh is bound
  in another space than its armature, pose() left it drawn twice its size. Done in a body frame read from the bones
  (Tripo bodies face +x in their rig), seats measured on the skinned mesh: the skull's top from a ring of hair heights
  round the head's middle (`headShape`: a topknot lifts the hats, the jade crown sits on it), the hip's side, the back,
  the shoulders, the chest's front (the cloak's cords and clasp; a fur ruff for 白狐裘).
  Pictures `portraits/ward-<id>.png` (outfits full length 270x360, pieces 96x96) come from the scratch viewer
  `zz-ward.html` (?o= &hat= &cloak= &belt= &anim= &yaw= &view=bust &only=1 &noweapon=1; logs with `__T2_FITLOG`, cloth
  catches up on slow frames with `__T2_CLOTHCAP`). Tests: scratch ward/t/wardlogic.mts (rules, old saves, files) and
  ward/t/wardgame.cjs (every outfit with pieces in the built game: body size, pieces, cloth, moves, errors).
  A Tripo run can come back untextured (grey preview, a flat grey texture): run it again.
  2026-12 six more (owner: more good-looking clothes): 赤凰红衣 robe-hong, 墨竹书剑衫 robe-mozhu, 胡服骑装 robe-hu (warm),
  江南蓝衫 robe-lan, 银鳞战甲 robe-yin (cape), 飞鱼锦袍 robe-fei2 (hat). quality=max came back at ~2M tris: slimmed to 125k
  with weld + simplify + 2048 webp (scratch /tmp/wslim.mjs: gltf-transform), pictures cropped from the Tripo previews.

- 铸兵 (owner: each foe drops its own element's stuff; a weapon atlas where each weapon needs different things; after
  转职 the weapons keep climbing, stronger and stranger). Data in `src/game/mats.ts` (a leaf: elements `EL` / `ELS`,
  materials `MATS` ids `<el>_c|_r|_x` = 粗 / 精 / 极, `STAGES` one to five, `recipe(el, n)`, house element `AFFINITY`
  (共鸣 x1.25), forged shape by house `FORM_OF`, names `fwName`), rules in `src/game/forge.ts`. Nine elements, one per
  kind of foe: 山贼 火, 女飞贼 风, 野和尚 土, 刺客 毒, 伪朝禁军 雷, 奸商 金, 妖道 木, 水寇 and fishing 水, 雪狼 冰;
  leaders, the wanted and far rings drop 精; each great foe its 极 once a day (`GIANT_X`, 剑冢守灵 风, 玄阴真人 木 by
  chance). `dropsOf` / `giveMats` (jianghu.ts dropFrom calls them; snow.ts wolves, play.ts landFish). Weapons are ids
  `fw:<el>:<n>` in `P.gear` (jianghu.ts gearById builds the Gear, gearName names it for the house); a stage above the
  first reforges the one below (`fwForge`); stages 4 and 5 only with `P.hero` (a 散人 stops at three). Effects:
  sim.hit wraps hitCore with `wpnPre` (金 crit x2 and breakArmor, 土 knock) and `wpnHit` (the element), acts calls
  `wpnSwing` on the third cut, kill `wpnKill`, dodge `wpnDodge`, step `wpnStep`; effect blows are noScale, weapon shots
  carry `wpn` (projSub sets noProc) so nothing loops. Look in hand (`render/forgedLook.ts`): the house's own weapon takes
  the element's light by stage, a halo from 四阶, motes from 三阶, 异象 flourishes at 五阶, the trail in the element's
  colour (Juice). Panel `ui/Atlas.tsx` (G anywhere, 打造 at 张大锤: `game.kind` forge / atlas / gear). Per house forged
  shapes (FORM_OF is ready, the glyphs in the atlas already follow it) are not built as 3D models yet.
  Test: scratch forge/t/forgetest.mts (drops, gating, every element vs dummies) and atlasgame.cjs (built game).

- 河 (owner: the river had no texture, no character): `render/Water.tsx` bakes a water map (depth, distance to the bank,
  flow along the channel) and draws ripples running with the current, foam on the banks, the sky's reflection, sun
  glints, spring petals and autumn leaves carried down, ice in deep winter; `RiverLife`: reeds, lotus in still water,
  river lanterns at night (all on festivals), dawn mist, a carp leaping. The riverbed (Terrain ground shader): sand ribs,
  stones, weed, caustics. Shared uniforms `WATER_U` (season.ts), set by Climate.
- Swimming (owner: in deep water you swim, not walk): sim `physics` sets `f.swim` out of your depth (ground below
  WATER_Y - 1.2, afloat on the floor 1.1 under the surface); the body glides (accel 2.6, turn 5, speed x0.62). Rig: the
  `swim` clip (a breaststroke lying flat; bodies without one borrow shadowblade's, `SWIM_SRC`), raised 0.7 to lie along
  the surface, treading water when still (idle sunk 0.2, bobbing), a lean into turns, weapons stowed while stroking.
  Test: scratch jiao/swimtest.cjs.
- 覆舟河蛟 swims (owner: it must not stand): giants.ts look `serpent`, `render/GiantSerpent.tsx` gives the Tripo dragon a
  made spine (10 bones), each leg in three bones (shoulder or hip, elbow or knee, foot; joints measured on the mesh) and
  a hinged lower jaw (23 bones), every joint on a spring (the tail lags and swings through turns); poses per move on the
  sim's clock (claws raised and jaws wide, raking, roaring), idle gestures between blows (glance, head shake, snarl,
  dip, tail flick, claw flex); the fighter stands for its neck (`ZC`) so blows reach the head. The body lies along its path
  (`bodyPath`: follow the leader from the neck, the head easing round to the sim's facing, joints never folding past
  MAX_BEND, straightening behind the head when still); bones turn yaw after pitch ('YXZ'). Between blows it swims rings
  round its target (giants.ts, look serpent: waterborne, keeps to deep water, turns back where it shoals), eyes on you.
  zz-serpent.html &dbg=1 colours each part by its bone; zz-fight.html runs the real sim at a fixed 30 fps and captures
  frames (scratch jiao/fight.cjs + sheet.py: contact sheet and gif; &rig=1 draws the player, &walk=1 swims him round). Where it cuts the water it fills `WATER_BODY` (Water.tsx: white water hugging the body, rings
  pushed out) and throws spray where a bone breaks the surface fast (`WATER_FX` queue in WaterFx.tsx). Scratch viewers:
  zz-serpent.html (?poses=swim,jbite:0.6,whirl:1.5&views=side,persp) and zz-pool.html (the dragon in its pool with the
  real water, fast in software: ?move=jbite&t=0.8&speed=5&circle=9&h=6&r=30&ang=0.3).

- 天魔本相 (the owner's purple Tripo demon king, `giant-tianmo.glb`, giants.ts `tianmo`) lives in 天魔窟 (room theme
  `abyss`, door at `ABYSS` on 天阙's mesa behind the hall, 魔 on the big map); the owner wants it seen sooner, so the door
  opens as soon as 伪帝 falls (`roomOpen`: storyDone), not only at the sequel's end. Beaten early, the sequel's 下天魔窟
  hands itself in. Made on the cave's floor (it used to fall 148 m from the land's height). Scratch tm/tm.mts walks in.

- 一招一相 (owner: every move must look its own; before, every move of a house drew the same sweep, strip and circle):
  each move of the second book has a Look (`src/game/looksKit.ts`, hooks defined in `src/game/looks.ts`): cast, act
  (after each action runs, with what it did: foes struck, spots, the blink's start, pets), hit, zone ticks, delayed
  falls, every frame, dash hits, landing, chain jumps, strikes, and the kit's kept states (orbit, parry, absorb release,
  seed burst, revive). Where a look draws an action, kit.ts leaves out the house's generic drawing for it and sends the
  impact itself (`shapeImpact`, so grass and dust still react); `keep` lists actions left to the generic. A look draws
  with `LookCtx` (`at` / `ga` points round the caster, `cut`, `thrust`, `cracks`, `slam` (stone, dust, cracks, bent air,
  no rings of light), `stroke`, `motes`, `haze`, any vfx call). Two new renderers: `render/vfx/strokes.ts` (lines
  through the air: blade, gold, qi, wind, string, frost, spirit, jade, ember glow; ink, smoke, blood, vine, chain, water,
  shadow, sand, rope, paint things; paths arc / line / helix / spiral / circle / rise / zig / pts; a head that runs along
  and a tail that follows; glows also drawn faintly with normal blending underneath so they show on snow) and
  `render/vfx/motes.ts` (one painted atlas: petals, lotus, leaves, feathers, coins, banknotes, talismans, paper, notes,
  glints, shards, drops, ash, butterflies, gu beetles, snow, blossom, fur, gears, bone, ink, sand, puffs, ripples, scales,
  sparks, embers, chips, gold leaf, a paper doll, and 31 written characters `GLYPHS`; modes burst / fan / fall / rise /
  swirl / stream / ring / hover / line; things tumble and settle on the ground). Types shared in `game/lookTypes.ts`.
  The hit event carries the move (`skill`, also for late hits: shots via HitOpts.skill, zones and delayed blows via
  kit `strikeSkill`); Juice draws a lighter hitImpact (no slash mark) for a move with a look, and nothing for poison /
  bleed / burn ticks (`dot:` skills). A look's zone shows by its own matter: render/KitAuras draws the house's disc,
  circle, rim wall, rising bits or line strip only where the look's `aura` asks (arrays keep a circle of their kind).
  New shot looks: sword (御剑), notice (停牌), hawk (鹰击), swarm (蛊虫), worm (噬魂蛊); shot ribbons only where the shot
  is a streak (`shotTrailStyle`), swarms / hawks / fuses shed their own motes (Juice `shotMotes`). The old seven
  houses' thin moves got a touch at the press (`game/looksOld.ts`, sim.cast calls `cast` for non-kit moves).
  Check: `npx tsx tools/fxunique.ts` (no two moves may draw the same: before 145 identical pairs, now 0, none 75%+
  alike); pictures of every move at three moments in the scratch viewer zz-fx.html `set=move&at=auto` (real sim,
  plain field, haze on, `view=back` for the game's camera); checked on a real GPU in the owner's browser pane for a
  sample (vines, cleave, 斩立决, 五毒天罗 web, 符墙). Headless Chrome on this container sits near its memory cap with
  the game (about 4 GB RSS, same before this work): run one browser test at a time.

## Code
- `src/game/`: pure logic, no React/three. `sim.ts` (Sim.step), `skills.ts` (all 35 moves as data + hooks, ported
  from 天阙 1: same timings, reach, damage, statuses; its `vfx.*` calls become `s.vfx(name, ...args)` commands in
  `sim.vq`, run by `Juice.tsx`; emperor effects by key: `emp.dragon/charge/cage/seal/edict/fan`),
  `progress.ts` (levels, points, save in localStorage `tq2_progress_v2`), `heroes.ts`, `foes.ts`, `world.ts` (terrain).
- `src/render/`: `Scene.tsx` (loop + camera, scope zoom), `Rig.tsx` (Mixamo models, clip plan: one key per move
  `kr_* aq_* fy_* yr_* tz_* jy_* dx_*` with 天阙 1's clip choices, plus a pose layer for spins, flips, leans,
  levitation), `World.tsx` (village dressing, den palisades: shapes merged per material by `build.tsx`), `Tianque.tsx`, `Juice.tsx` (effects, sounds, shake, projectile meshes), `HouseFx.tsx` (地仙 / 交易员
  world things drawn from zones), `vfx/` (天阙 1's VFXSystem, MonkFX, EmperorFX, ImperialFX, DragonFX; guard.glb).
- `src/ui/`: `Hud.tsx`, `Panels.tsx` (start screen, skill tree). `src/input.ts`.
- Models in `public/models` (Tripo + Mixamo rig); the 散人 borrows shadowblade.glb clips.

## Run / test / deploy
- `npm ci`, `npm run dev`, `npx tsc --noEmit -p .`.
- Headless (no GPU): `BASE=/ npx vite build --outDir /tmp/t2b`, `BASE=/ npx vite preview --outDir /tmp/t2b --port 4191`,
  `URL=http://localhost:4191/ node tools/tests/smoke.cjs` (every move) and `tools/tests/ai.cjs` (bandits fight, xp).
  巡检 (all start choices x walks to every den, every move in 14 situations, den fights, rules, soak):
  `npx tsx tools/sweep.ts` (~15 min, prints findings). Real software render screenshot: `tools/tests/shot.cjs` (SPOT=village|village2|den|far|tq|tqroad|tqfar).
  Hooks: `__T2` (sim), `__T2_PRESS(code)`, `__T2_HOLD(code, on)`, `__T2_TURBO`, `__T2_VFX`.
  Per move in plain node (dummy 5 m ahead, damage, first hit, statuses): `npx tsx tools/movecheck.ts [id ...]`.
  One move's effect really rendered: `MOVE=true_dragon AT=0.4,1.2 OUT=/path/x node tools/tests/fxshot.cjs` (effects
  run on sim time, so slow software frames still show the right moment).
- Deploy = push to `main` (GitHub Pages workflow). Site: https://sonic-1108.github.io/tianque2/
- Don't `pkill -f` a pattern that is in your own command line.
- 夜晚 (owner: the village lit up, a busy night market): `render/NightLights.tsx` (lantern poles down 青石集 and the village
  roads, strings across the market, a pair at every stall and house door, light pools, 6 real lights picked near you, lit
  from dusk by `clock.light`), `render/NightMarket.tsx` (carts of the `life: 'night'` folk in places.ts NIGHT / CROWD,
  steam, smoke, the fire breather). life.ts: stalls stay open till 23:00 on dry nights, strollers go to `NIGHT_SPOTS`.
- Raids: indoors counts as where the room's door is (a room at 21:00 used to settle the raid off screen). The bed on a raid
  night wakes you at 21:00 and puts you outside (`raidDueTonight`, `warnRaid`, `Sim.leaveRoom`).
- Effects: `render/vfx/KitFX.ts` (per-house sweeps / strips / circles, `HOUSE_LOOK`), `vfx/sigils.ts` (18 circles),
  `render/KitAuras.tsx` (zones, buffs, dots), `render/shotLook.ts` (arrows, talismans, notes, qi). `tools/fxaudit.ts`.
- Camera (owner: closer, and a way to see faces): `cam` default dist 4.2, wheel 1.4 to 14 (close in, the target rises to
  the head). V 端详 (`look` in render/Scene.tsx): the nearest body in front (or yourself), framed at the eyes (head bone
  to its HeadTop), FOV narrowed, depth of field in Post (a second composer, mounted only then), HUD hidden (`.looking`).
- 传送阵 (`src/game/gates.ts`, drawn by `render/Gates.tsx`, panel `gates` in ui/Games.tsx): 17 gates (village, every
  waystation, a 长亭 on each far road, 永安城外, 天阙古道口, 断剑冢, 雪岭营地); lit when you come within 10 m
  (`done['gate:'+id]`), F on a lit one to travel (not in a fight, a raid or an escort); 传 on both maps.
- 雪岭 (`src/game/snow.ts`, drawn by `render/Snow.tsx`): the reachable snowfield in the north-west corner (camp at
  `SNOW_CAMP` in layout.ts, a leaf module so places.ts can use it). 寒气 above `SNOW_Y - 8` (fires, 姜汤 from 老参客,
  full: slow and a slow bite that never kills), 天山雪莲 `LOTUS` (F, back after a day; 孙伯's want), downhill sliding
  (`snowSpeed`), 雪狼 packs (animals.ts kind `wolf`: warn, charge, bite 5%, your swings hurt them; okSpot `corner`
  for the square map's corner), 冰窟狂僧 · 苦寒 (an elite, once a day), the summit (名号 一览众山小). The hunting band
  keeps away from the camp. Test: scratch snowtest.mts.
  Laid out by hand in `src/game/snowmap.ts` (owner: the raw ridges were a buggy maze): `SNOW_ROAD` (valley from a fork
  on the 天阙 climb, 山门 at the snowline, canyon, camp terrace, basin, cave), `BASIN` circles, `PADS` (camp, gate, lake,
  cave apron, shelters, pavilion), the peak `SUMMIT_TOP` with its spiral ledge `SUMMIT_PATH` and the 半山石龛 fire
  `NICHE`; world.ts `snowLand` turns these into ground (open floors, cliffs and crags round them, fading into the land)
  and `fillSnowPits` fills every hollow so nobody is trapped. Things on it (gate, pavilion, tents, stakes, stupas, the
  ruined gate, stele, shelters) are `SNOW_PARTS` (BUILDINGS) and must match render/Snow.tsx. Layout check: scratch
  snow2/dump2.mts + render2.py (hillshade, reach from the camp, traps); walk: snow2/walk.mts.
- Ground (all maps): `groundHeight` reads the 4 m grid as the same triangles the near terrain chunks draw (Terrain.tsx
  chunks are 128 m on the grid, LOD0 = 4 m), so feet are exactly on the visible ground; the camera lifts over rises
  behind you and pulls in rather than sink into a slope (Scene.tsx); a body can never walk or be knocked out of a room's
  rect (it used to drop onto the world's rim); boxed in by steep slopes on every side, you scramble out after 0.8 s.
- 秘境 (owner: real 3D, very detailed, distinctive; Atlas credits are plentiful): places made by World Labs Atlas as 3D
  Gaussian splats and walked like rooms. Pipeline `tools/atlas/scene.py`, run by `.github/workflows/worldlabs.yml`
  action `scene` (repo secret WORLDLABS_API_KEY, never printed): stage `t2i` (text to image with depth, 4 samples; look
  at them, pick one), stage `world` (`pick`, optional `stands` for a corridor: three rounds of atlasGenerate views round
  the capture point, then posedImages2Splats, about 20 min) . Takes land on the `worldlabs` branch (worldlabs/<name>/:
  t2i-*.png, v-*.jpg views, splats.spz, every request and result JSON). Then `python3 tools/atlas/floor.py splats.spz
  <id> --radius 16` writes `src/game/realmData.ts` (flip, levelling turn, floor heights, wall distance field, vault)
  and copy the spz to `public/splats/<id>.spz` (`tools/atlas/slim.py` drops faint splats / SH if one is too big).
  Game side: `src/game/realms.ts` (REALMS: door in the world, capture point off map at x/z 4400, scaled so the capture
  eye is 1.6 m since Atlas depth came out half size, spawn, exit ring), each realm is a room of interiors.ts with
  `realm` set (no walls / furniture; sim floorAt and pushOutOfRealm use the grid; Scene keeps the camera out of its
  walls); drawn by `render/Realm.tsx` with Spark (`@sparkjsdev/spark` SparkRenderer + SplatMesh, loaded on first
  entry with a progress line, kept after), Post switches to NEUTRAL tone mapping inside so the painted colours stay.
  寒寺遗窟 (the ice cave on 雪岭, door at its mouth; the mad monk 苦寒 sits in its hall: foes inside a 秘境 can target
  you, sim think) and 剑冢深处 (a cleft behind 断剑冢's stele, `place` door resolved in interiors.ts) are live.
  House interiors the same way: data key `room-<theme>` makes that room a splat room (moved to its own grid at
  x/z 5000+, people take `openSpots`, the home's bed / rack `spots`); 石伯家 is done; the other 12 kinds have their
  text-to-image picks chosen (worldlabs branch room-<theme>/t2i-*.png; picks: elder 1, hunter 0, herbalist 0,
  carpenter 3, weaver 1, scholar 0, elders 2, tavern 1, inn 0, shrine 2, throne 0, teahouse 2, home 0; walk 1.2, tavern
  / inn / teahouse 1.6, shrine 1.0, throne 2.5). hunter / herbalist / carpenter got their views and need only stage
  `splats`. The Atlas account ran out of credits (402 CREDITS_UNAVAILABLE) on 2026-11-14: the owner has to top up.
  Atlas also caps open tasks per kind and request rate (429; scene.py waits and retries). `tools/atlas/take.sh <take>
  <id> <radius>` brings a finished take in (rooms: radius 7). A bare splat viewer for checking takes: scratch sv/.
  Tests: plain node walk (scratch realm.mts, REALM=<id>). Software rendering draws splats in game, slowly
  (scratch realmshot.cjs hides the HUD for a clean picture).

- 草木 (owner: the trees, grass and flowers were poor; `render/Flora.tsx`, textures `render/floraTex.ts`): the 7000 trunks
  of world.ts TREES (still the collision list) are grown in code as nine kinds (`kindOf`: willows by water, bamboo in
  noise groves, firs high and on 雪岭, pine / 槐 oak / maple / ginkgo / peach blossom / dead snags): bark tubes on a real
  skeleton plus foliage cards from one painted leaf atlas (8 cells of 512 px), crown-round normals and inner darkness,
  wind sway and leaf flutter (`FLORA_U`), seasons in the shader (autumn colour per kind, bare boughs in winter, peach
  flowers in spring, snow via withSnow). LOD: near (within `uNearR` 80 m of the camera, re-picked every 10 m) is the
  full tree and casts shadows; far is a few big cards; they cross-fade by a dither. The village's yard trees, groves
  and the square's old locust (game/dress.ts DRESS, `PLANTED`) are grown the same way (VillageDress no longer builds
  them). Grass is blade tufts in 12 m tiles worked out once (`makeTile`): dense near (17 m), sparse to 46 m, gusts
  along the wind and parting round your feet (`GRASS_U`); wildflowers by kind and season within 30 m; `Shrubs` under
  half the trees and in field patches (re-picked round the camera, to 150 m). `GRASS.mat` is still what Climate
  darkens in the wet. Scratch viewers: zz-flora.html (?season=0..3&kinds=..&cam=&at=&far=1&snow=) and zz-atlas.html.
- 画眉 (owner: the bird by you looked like blocks; `render/Thrush.tsx`, mounted in Scene after the bodies): a body and
  head with a feather-scale texture and the hwamei's white brow, a bill that opens to sing, legs that tuck up; each
  wing is a joint skeleton carrying ~37 textured feathers laid out on the CPU every frame (fold, flap, sweep, twist,
  bend), a ten-feather tail that domes shut and fans open. It sits on your right shoulder (the Mixamo rightshoulder /
  rightarm bones) when you stand or stroll: head snaps, tail flicks, preening, song, asleep and fluffed at night; it
  flies (bounding bursts, banking) when you run, fight, jump, swim or ride, and lands again with a flare. Runs on the
  sim's clock. `__T2_BIRD` for tests. Viewer zz-bird.html (?poses=perch,down,up,glide,flare,sleep).
- 同伴 (owner: swap the two companions, and they must go in at once): roster panel `ui/Party.tsx` (P, or from the bag):
  two slots at your side, the five who can join (portraits `portraits/comp-<id>.png`), swap from anywhere (`callComp`:
  one called from far comes along the road after 2.5 s, `sendComp` home sets off and is simply there), stance 抢攻 (go
  for any foe within 18 m of you, the one you hit or who hits you first) or 护卫 (only who comes at you),
  `P.partyStance`. Companions run at your speed (`dash` to catch up), cut full three-hit chains with your push and
  launch, use their house moves between chains, step out of giants' marks; the thrower's darts now fly at her target
  (they used to turn toward you). Perks `COMP_PERK` / `compPerk` (sim.hitCore): 石猛 sturdier and heavier, 柳飞燕's darts
  slow, 了尘 heals, 莫寒's first blow on an unhurt foe is a double crit, 韩烈 near you takes a tenth off what you suffer.
  Test: scratch party/party.mts.
- 账号 / 大江湖 / 聊天好友 (owner: accounts by email and password, everyone online in one world, chat and friends, 组队 from
  the start). Server: `relay/` (tianque2-relay.msjzxy2022.workers.dev): `/r/<room>` the old 联机 rooms, and `hub.js` (one
  Durable Object "main", SQLite): `/api/register|login|logout|me|save/get|save/put|password` and the world socket
  `/w` (auth first, then `st` presence 4 Hz, throttled `w` list to all, `chat` world / near (60 m, same room) / party
  (the 联机 room) / whisper (left as a letter for an offline friend), `freq` / `fans` / `fdel` friends, `inv` / `invr`
  invites). Passwords: PBKDF2 100k in the page (salt `tianque2|email`), again 2k rounds with a random salt on the hub;
  tokens random, kept as SHA-256; login misses rate limited. No mail service: no verification or reset by mail.
  Deploy the server: `gh workflow run t2-relay.yml -R sonic-1108/tianque-assets` (checks out tianque2 main's relay/,
  wrangler deploy with that repo's secrets, then checks / answers and a wrong login gives 401); tianque2's own deploy
  step stays skipped (no secrets here). Client: `net/account.ts` (session in localStorage `tq2_auth`, cloud save of
  tq2_progress_v2 + tq2_world_v1 a minute after a change and on page hide; a sign-in that finds a cloud save asks which
  to keep, or takes it when this device has nothing), `net/world.ts` (socket, others as `GHOSTS` stand-ins: 16 benched
  team-npc bodies made after the 联机 slots, skipped by think / physics / acts / pushing, eased to where their owner says,
  their body from a whitelist; party members are not doubled), `render/Others.tsx` (name tags, gold for friends),
  `ui/Chat.tsx` (Enter, /n /s /p /w 名号, friend request and invite notices, the save choice), `ui/Online.tsx` (O: 账号 /
  好友 / 在线 / 组队), F on someone online (ui/Dialog PlayerDialog), the start screen's 登录 / 注册, minimap dots. 联机
  (`canCoop`) is open from the start. `__T2_NET` for tests. Local test: `wrangler dev` in relay/ (port 8787) and the
  game with `?relay=ws://127.0.0.1:8787`; scratch wr/hubtest.mjs (API and socket, 32 checks) and wr/nettest.cjs (the
  game page plus a socket player: sign up, meet, chat, F, friends, invites both ways, cloud save on a fresh page).

- 玩不到头 (owner: the game felt played out; optimise it and add play). Four endless things:
  修为 (`src/game/xiuwei.ts`): past Lv 30 `gainXp` sends experience into `P.xw` (points at `xwFor`, toast from the sim via
  `takeXwUps`), five 心法 (刚劲 伤害, 体魄 气血, 身法 移速 cap 24%, 内息 内力 and 减伤 cap 18%, 机缘 铜钱 and 奇遇赏赐) put in
  the skill tree (K, `XiuweiBox` in ui/Panels.tsx), 境界 names every ten; `xwOf` is read where gear is (sim power, damage
  taken, speed, mp, jianghu `fullHp`, play `earn`). HUD: 修为 tag by the level, the xp bar turns purple.
  江湖奇遇 (`src/game/events.ts`, drawn by `render/Events.tsx`): every 2.5 to 4.5 min out on the land and quiet, one of
  商队遇劫 (bandits loading a cart, v-cart.glb), 江湖约战 (a named elite waiting: bodies must fit the names, DUELISTS),
  天降陨铁 (a falling star, glowing iron, three seekers, stand in the crater to dig), 藏宝残图 (a 22 m circle on the
  map, warmer / colder on the HUD, sometimes an ambush), 高人试招 (an old man, `still` mode: three purple marks round you,
  step out). 110 to 240 m away on flat open ground (`okSpot`), a purple pillar, 奇 on both maps, a box under the quest;
  waits while you're at it, else runs out in 5.5 min. Bodies benched last in the sim (`makeEvents`, after the ghosts).
  轮回秘境 (`src/game/lunhui.ts`, panel ui/Lunhui.tsx): 算命的 · 刘半仙 (market stroller) sends you into a hall (room theme
  `lunhui`, no door of its own: the way out is where you stood). Stages of 幻影 scaled to your level, a 幻影 ring boss
  every fifth, from the third a 35% chance of a twist (狂暴 铁壁 人潮 速决, more pay); after each stage pick one of three
  机缘 (`BLESS`, applied through `lhMods` in the sim). Fall or walk out ends it; best depth in `done['lh:best']`.
  排行榜: hub `/api/rank/get` (anyone) and `/rank/put` (bests only go up, sent with every cloud save), O → 排行
  (轮回秘境 / 试炼塔 / 修为 / 奇遇). Test hooks `__T2_PLAY` (startEvent, finishEvent, startLunhui, pickBless); scratch
  play2/game.cjs walks every event, five stages and a fall.
- Speed: rocks in 160 m cells, `Builder.build()` merges per material per 160 m cell (centred on the village), Rig skips
  bodies out of view beyond 12 m and only bodies within 36 m cast shadows (giants always). Headless village view went
  from 2.7M to about 1.5M triangles a frame. Den fires are live flames (`render/Fire.tsx`, instanced), festival lanterns
  hang from ropes and posts (Festive.tsx), the key help and the quest box stack in `.hud-tr`.
- 打击和场景 (owner: effects were poor and fights touched nothing; realistic 武侠, deep). Every blow that reaches the
  ground becomes an `Impact` (`src/game/impacts.ts`: point / ring / arc / line, power, element `El`) read from the sim's
  own effect calls (`Sim.vfx` runs `fromVfx`: groundSlam, rocks, fireColumn, ice*, stoneSpikes, kitArc / kitBeam /
  kitSigil with the house's element `HOUSE_EL`, ground rings, palm, charge, tracer, chain, ultimateImpact) and events
  (`Sim.emit`: hit, land, dodge, kill) and the melee swing itself; `Sim.impact` queues it in `sim.envq` and breaks what
  it reaches. Renderer `render/env/`: `EnvFx.tsx` (by `surface.ts` ground type: grass, dirt, stone, snow, water, ice,
  wood, mud): decals (`decals.ts`, one draw, painted atlas: crack, scorch that smoulders, frost that glints, stain,
  gouge, crater, footprint, blood; laid over the ground's shape), puffs and bits (`particles.ts`: billows of dust /
  smoke / mist / steam; clods, chips, snow, drops, ice, splinters, jar shards, planks, staves, leaves, grass, embers that
  bounce and lie), grass bent by the shock and marked scorched / frosted / poisoned / torn and trees shuddering
  (`envU.ts` uniforms read by Flora.tsx), leaves (or snow) shaken off trees near a heavy blow, splashes on water (WATER_FX),
  fire and thunder lighting the place (VFXSystem lights), thunder at night flashing the sky (`weather.flash`), mist rings
  in rain, zones' marks and smoke, footprints in snow and mud, a fine blood mist on hard hits.
  可打碎: `src/game/breakables.ts` (273 jars, crates, barrels, baskets at dens, market, tavern, smithy, inns; seeded),
  solid (`pushOutOfBreakables`), broken by impacts and shots (`shotBreaks`), loot (coins, 铁料, 血参; den ones better),
  back after 3 to 5 min when you're 55 m off; drawn by `render/Breakables.tsx`, pieces by EnvFx (`sim.breakq`).
  Effects (realistic): sparks are streaks along their flight (`StreakPool`), dust a rolling billow, every particle and
  rock lands on the real ground (`PARTICLE_FLOOR`; they used to start and bounce at the world's y = 0); kit sweeps are
  streaked, curved, white-rimmed and dissolve from the tail; beams flow and taper; the weapon trail is streaked.
  Realism rules (owner's style 写实武侠, checked on a real GPU): an element comes from the move, never from a colour for
  slams (`groundSlam` is always earth, `chargeWave` wind); bandits wear their house's own colour (no cold side colours:
  SIDE in skills.ts, houseColor in moves2.ts); flashes are capped and softened (VFXSystem.flash); sparks are thin; rocks
  (DebrisPool) are lumps of the ground they came from (`PARTICLE_FLOOR.soil`), settle and sink; one crack or crater
  mark is at most 4 / 5 m, a bigger blow breaks the ground in several places; the old flat glowing `decal` and shows'
  landings go to render/env (`PARTICLE_FLOOR.mark` / `.hit`); a zone's `slash` is man-sized cuts scattered inside it;
  the same blow again on one spot (zones ticking) marks the ground once (`again` in EnvFx). 万剑归宗's sword wheel
  gathers over the field ahead (round his head it filled the camera).
  All effects redone like 燕云十六声 (owner's pick; every circle kept but pressed dark): 气浪 `render/vfx/haze.ts`
  (shells drawn into a half-res offset map each frame: sphere blast, torus ground shock, arc sword qi, tube push, heat
  shimmer; Post.tsx `HazeEffect` shifts the frame by it, `__T2_HAZE` for tests) fed by rings, hits, slams, palms,
  charges, kit sweeps / beams / circles, fire and the whirlwind; 刀光 thin white-hot edges with a faint blur (KitFX
  `revealing`, strips `flowing`, the weapon `RibbonTrail`, slashMark pale); rings a faint broken pale crest; fire is
  real flames with smoke (`vfx/flames.ts`, fireColumn, wide fire zones catch in more places); lightning jagged forked
  flickering bolts (`vfx/bolts.ts`, vfx command `bolt`, kit `lightning` and chain lightning, 'lightning' beams); ice
  clear with cold mist; poison a murky low mist; zone discs, circles, walls, shields, shot glows, the monk's gold, the
  dragon (tone mapped), emperor crescents and ShowFX light all pressed down. Review harness (owner's browser, hidden
  pane): place the player, stun three foes ahead, set `__T2_CAM.yaw` to the facing, cast with `__T2.cast(p, id)`,
  freeze with `__T2_TURBO = 0` at the moment wanted, screenshot.
  Tests: scratch env/envtest.cjs (every element on grass, village, snow; a jar blocks, breaks, comes back; a crate needs
  two blows), env/look.cjs (software render of the marks).

- 四方 (owner: the map was run through and too small; 4 km now, four lands): `WORLD_R` 2000, the old 2 km map is
  `INNER_R` 1000 in the middle and unchanged (its painted map `mapsample.ts` reads only inside it; its trees, shrubs and
  rocks are made as before over INNER_R). The land beyond is `src/game/outer.ts` (a leaf): `outerLand(x, z, pathDist)`
  (steppe swells and stony ridges in the north, gobi, dunes and 雅丹 in the west, hills and karst towers in clusters in
  the south, a green shore falling to beaches and sea in the east, headlands that drop sheer, islets; snow peaks in the
  north west corner, a dry range in the south west, the world's rim of mountains on the land edges, the sea open to
  the east), its rivers (`RIVERS`: the old NE and SE rivers carried on to the sea, the 银溪 across the south; fords where
  roads cross, roads come down gently to them), lake, crescent spring, swamp; `seamRange` is the old map's rim carried
  on as a real range, cut by four passes; `OUTER_ROADS` (spokes from the old roads' ends, roads in each land, a coast
  road joining them) are in world.ts `pathDist`. world.ts `rawHeight` blends inner and outer at the seam and keeps a
  biome per grid point (`biomeAt`: sand, lush, steppe, beach) for the ground shader (Terrain.tsx `biome` attribute) and
  the plants (Flora `kindOf`: 胡杨 `poplar` and 榕树 `banyan` are new kinds; grass none on dunes or beaches). Ice only
  where `freezes` (old map, the north). Water.tsx: the old water map as it was plus `outerWaterMap` (3.9 m cells; the
  sea gets swell and breakers in the shader). Far trees are drawn in 1 km cells; from down inside the old map the outer
  cells, chunks past the range and rock cells past 650 m aren't drawn (village draw calls about as before).
  Content: `src/game/regions.ts` (towns `TOWNS` 敕勒川 / 月泉镇 / 银溪寨 / 望潮镇 of Tripo props `bj-* xy-* nj-* dh-*`,
  飞狐关 and its wall, 流沙故城, 烽燧, 风雨桥 (deck level with the banks, `BRIDGE`), 蛊神坛, 望海楼, piers and boats;
  `OUTER_SOLIDS` drawn by render/Regions.tsx; `REGION_FOLK`, appended to ALL_FOLK; `SPOTS` for the quests). Four new
  outlaw kinds (FOE_KINDS 7..10, the added houses' moves: 狼帐武士 bow, 马匪 spear, 血蛊门徒 poison, 海寇 twin sabres;
  `OLD_KINDS` = 7 keeps the old dens' kinds) and 16 dens with `land` set, appended after 天阙's (their men and the
  region folk are made last in the Sim constructor, `makeDen`, so no other number moves; the old story skips them).
  Lords: 狼主 · 赫连铁穹, 沙海枪王 · 拓跋烈, 蛊母 · 乌桑, 鲸王 · 邓沧澜. Sheep, camels, horses you can ride on the steppe.
  7 gates. Quests: 第六章 · 四方 (`v7`, 20 steps, appended at the end). Maps: `public/world_map.jpg` (whole 4 km, made by
  `npx tsx tools/worldmap.mts` then saved as jpg, rerun after terrain changes) under the painted old map on the minimap
  and the big map (wheel zoom, drag pan). Tests: scratch ow/flow6.mts (node: folk, dens, gates, each land's foes fight,
  chapter six end to end), ow/towns.cjs (built game at each town: errors, calls, triangles), tools/tmp roadcheck
  (slopes and water along every outer road).
- 鞋履 (owner: items, shoes that speed you up; `src/game/shoes.ts`, a leaf): a fourth gear slot `boots` (jianghu.ts
  `SLOTS`; 疾风靴 c1 moved there, old saves that wore it as a charm are moved in `equipped`). 草鞋 / 千层底布鞋 from the
  village's 钱小二 / 阿秀, 鹿皮快靴 forged, 踏雪靴 at 雪岭 (no sliding or slowing on snow), each of the four lands' own pair
  in its town (马靴 rides faster `ride`, 驼绒沙靴, 涉水芒鞋 wades unslowed `wade`, 苗银铃鞋), the four lords' boots
  (`LAND_SHOE`, given the first time each falls, sim kill), 神行太保靴 from 石伯 for 四方归来. Shop shoes are wares of
  kind `gear` (economy.ts; play.ts buy gives them, `giveGear`); the atlas shows who sells each. Gear running speed is
  capped at `SPD_CAP` 0.45. 神行符 `haste` (bag item): 60 s x1.4 (the stronger of it and 糖葫芦 counts). Test: scratch
  ow/shoes.mts (sellers, old save, speed, wading, a lord's boots) and ow/shoeui.cjs (bag and atlas lists).
- 坐骑和船 (owner: a mount of your own; `src/game/mounts.ts`): `BREEDS` (four horses from 马贩 · 乌恩 at 敕勒川, two camels from
  胡商 · 康萨保 at 月泉镇; the better ones need that land's 声望), `SADDLES`, `HOOVES` (铁蹄掌 wades unslowed, 踏雪 also sand
  and snow), fodder / 豆饼 raise 亲密 (`bond`, up to +10%). Saved in `P.mt` (`have`, `cur`, `saddle`, `hoof`, `bond`,
  `boat`). Two beasts made last in the Sim (`makeMounts`, `mine`, `away` while stabled); X whistles the chosen one in from
  behind (`whistle`), left 320 m behind it goes home; `rideMul` (camels x1.4 on sand, horses slower there), `saddleH`
  (camel 1.75). Bag shows them (换). The boat (陈三伯, 600 文): moored at `boatHome()` off 望潮镇's pier, F to board,
  the deck is the floor (`sailFloor`), land stops it (`sailBlocked`), F near land to step ashore; drawn by World.tsx
  `MyBoat`; towed home when you're 700 m off. Test: scratch ow/mounts.mts, ow/mountui.cjs.
- 声望 (`src/game/rep.ts`): `P.rep` per land, tiers 陌生 / 友善 60 / 敬重 180 / 崇敬 400 (the land's title) / 传奇 800,
  each tier 5% off that land's prices (`repOffHere` in play.ts priceOf). From the land's dens (2, elite 6, lord 60) and
  第六章 hand-ins (25), finds in the land (town 10, 望景 / 秘洞 6, places 4, chests 5 / 10, 奇景 15), buying there (1, five a
  day). Wares a land keeps for friends: `Item.rep` [land, tier] (马奶酒 北境友善, 葡萄美酒 西域友善 at 金娘, 解瘴丹 南疆友善 at
  吴婆: clears poison, `buffs.zhang` 5 min, 避水珠 东海敬重 at 陈三伯 (for diving), 狼牙符 北境崇敬: 10 min -10% taken, `wolfT`);
  the shop list marks them (要南疆友善). rep.ts must not import play.ts (economy → mounts → rep → play → economy loop at
  load). Test: scratch rep/rep.mts, rep/repui.cjs.
- 探索和图鉴 (owner: things to find on the 4 km land; `src/game/explore.ts`, drawn by `render/Explore.tsx`): fog over the
  big map, 80 x 80 cells of 50 m, bits in `P.ex.fog` (packed every 8 s), lifted 110 m round you, 480 m from a 望景;
  `explored` is the share of land cells seen (pays at 25 / 50 / 75 / 100%, titles 行脚四方 / 天下行走). Old hands (Lv 30
  or into 第六章) start with the old map seen. `placed()` works out once from the ground (about 0.2 s): ~39 chests off
  the roads (`reachable`: a gentle walk down to a road), 11 望景 on reachable tops (cairn and pennants), 9 秘洞 at the
  foot of steep rises (rock arch, a chest inside), 63 `sites` for the book (towns, places, SPOTS, lakes, isles, views,
  caves), 10 `wonders` by season / hour / weather (look drawn by WonderFx points or the aurora / glory). The 图鉴 (N,
  or from the bag): 地方 走兽 鱼 宝物 奇景 (`BOOK_PAY` at half and all, titles), keys `P.ex.seen` (`p: b: f: t: w: c:`).
  Chests open with F (coins, the zone's materials, one 宝物 each, `CURIOS`). Big map: 望 and 洞 once found, opened
  chests, then the fog (the 奇遇 mark, quest and you stay on top). `__T2_EX` for tests. Test: scratch ex/place.mts,
  ex/explore.mts, ex/wonders.mts (node), ex/exui.cjs (built game). Folk in the four lands greet you by 声望
  (`repGreeting` in ui/Dialog.tsx); the bag shows the four lands' standing.
- 四方玩法 (owner: each land its own play; `src/game/landplay.ts`, panels `ui/LandGames.tsx`, things `render/LandPlay.tsx`,
  HUD `LandLine`): places worked out once (`lpPlaces`: the race oval of 8 flags east of 敕勒川, the archery lane, the
  caravan road 沙州南道, 16 herbs, 6 gu nests, 6 pearl beds). Bodies made last (`makeLandPlay`: three herders with
  horses and a lent horse, two caravan camels, six 马匪), flagged `scripted` (sim think / physics / acts and animals.ts skip
  them; Rig seats a `rider` at 1.05 and keeps him idle). 北境 (乌恩): 赛马 (50 文: 3 s count, flags in order within 11 m,
  herders ride the smoothed line at your riding speed x0.91 / 0.97 / 1.02 with a little rubber band; 1st 300 文 + title
  草原飞骑) and 骑射 (30 文: attack shoots the nearest standing target ahead within 40 m, 75 s; ten hits title 百步穿杨).
  西域 (康萨保): 驼队护送 is a tagged escort (`EscortSpec.tag`, `noAmbush`; jianghu calls `escortArrived` through
  `sim.escortArrived`), camels walk his breadcrumbs, a 45 s sandstorm (`lp.sand`, Climate browns and closes the fog)
  and 马匪 at a third and two thirds; 260 文, 西域 +25, title 驼铃知己. 南疆: 瘴林 (`inSwamp`) fills `lp.zhang` 3.5/s
  unless `buffs.zhang`; full, it bites 2.5%/s down to 15% (Climate greens the fog); 吴婆 gives one 解瘴丹 free; herbs
  (F, back next day, kind catch, 吴婆 and 御医 buy), gu nests (F 捉蛊, `P.gu` up to six), 斗蛊 with 阿朵 (`GU_FOES`
  ladder of five, bite > coil > venom > bite, a tell true two times in three, wins level your gu; title 蛊王). 东海: pearl
  beds (F while swimming or from the boat: panel `dive`, breath 12 s or 36 with 避水珠, three shells a bed a day; 珍珠 /
  大珍珠 / 南珠 sold to 阿蚌 and 陈三伯), squalls at sea (`lp.storm` every few minutes far out: weather storm, wind
  shoves the boat, flood fills in about 90 s: land first and you're paid, title 踏浪; else she capsizes and is towed
  home). Big map: 赛 射 珠. `__T2_LP` for tests. Test: scratch lp/lp.mts, lp/swamp.mts (node), lp/lpui.cjs (built game).
- 副本 (owner: three dungeons; layout `src/game/dungeonLayout.ts` (a leaf), logic `src/game/dungeon.ts`, drawn by
  `render/Dungeons.tsx` through Interiors, doors drawn in render/LandPlay.tsx `DungeonDoors`): 流沙故城地宫 (door by the
  stupa in 流沙故城, the west lord's den), 海底沉船 (door in the sea south of the fourth isle: swim to it, or F from the
  boat), 万蛊窟 (door by 蛊母's den in 瘴林). Each is a room after every other (`at` 6600 / 6750 / 6900, 6200), 22 x 96 m,
  four chambers of 24 m with cross walls (`Room.walls`, solid in world.ts through roomSolids) and a gate in each (closed
  gates push bodies back in `stepDungeon`). A run starts when you're inside and ends when you leave or fall
  (`DG(s).run`); each chamber's men (benched in `makeDungeons`, mode `tower`) are called up as you step in. Chambers:
  tomb: kill / plates in the mural's order (`order`, wrong: a volley) with spike rows (`spikeUp`) and darts (`dartX`) /
  two levers (F) with quicksand pits / 守陵将军; wreck: kill / crank thrice (F) against rising water / kill under falling
  crates / 鬼鲨; gucave: kill in poison mist (解瘴丹 wards) / break five eggs (swings, each bursts a swarm) / two braziers
  (F) by a poison pool / 阿蛮. Traps never take the last of you (`trapHit`). The chest: once a day the full haul (coins,
  the land's 精 x3 and 极, standing +10, first time +30, the 宝物 for the book and a title 摸金校尉 / 翻江龙 / 百毒不侵), a
  rope out at the end. HUD `dgLine`, big map 墓 船 窟 once found, the book's 地方 and 宝物 lists include them. A shove while
  sailing can no longer run the boat aground (stepMounts), and no 追杀 band comes for you at sea. Test: scratch dg/dg.mts
  (node, every chamber of all three), dg/dgui.cjs (built game, scenes and pictures).
- 首领心智 (owner: bosses go 红血 and learn their footwork from how you fight them, stronger and stronger, with a top;
  `src/game/bossmind.ts`): any fighter with `boss` (giants too). Saved per boss name in `P.bm` (lessons in five branches,
  fights, won, lost, best). Lessons come from what you do to it: 闪 your shots and long-range moves, 拆 your chain's
  second and third hits, 绕 blows to its back, 避 time in your zones, big casts, R charges, 追 your dodges as it swings,
  retreats, potions (play.ts `use` sets `sim.healAt`); a fight it wins teaches it more. Each branch opens four nodes at
  `NEED` 6 / 18 / 36 / 64 (20 in all, `MAX_NODES`; 雷彪, ring 0, stops at two a branch). Nodes: sidestep shots, rush
  you when far, zigzag in, bat shots aside / back off before the third cut, counter after two hits, no launch and a
  lighter third, parry and riposte / guard its back, slip round to your side, press its blows, spin when struck from
  behind / walk out of zones, break your R charge, dodge your casts, take a fifth less from moves / chase, punish your
  roll, rush your potion, throw darts. Hooks: `bmTick` (every frame from think, before giants branch off: fight start
  (max life x(1 + 0.02 n) when it starts whole, `bmBase`), 红血 below 35% (`f.red`: roar, knock back, +20% blows, x1.5
  chances and learning), lessons, delayed reactions), `bmThink` (after its usual wish: footwork through `wish` and
  `spdMul`), `bmTaken` / `bmDealt` in hitCore, `bmBeaten` / `bmWon` in kill (pay for what it knew, titles 知己知彼 at 10,
  破尽千招 at 20). Rig glows a 红血 body red; the target bar and giant bar show 红血 and 已学 n / 20; the 图鉴 has a 首领 page.
  Test: scratch bm/bm.mts (node: chains, shots, 红血, kill pay, reload, tougher return, cap), bm/bmui.cjs (built game).
- Skill points: back to the owner's rule, 3 at the start and 2 a level (`pointsAtLevel`; it had drifted to about one a
  level), and past 30 every 修为 point brings a skill point too (`spTotal`).
- 联机 with the new things (net/coop.ts): the party goes in and out of rooms with the host (hostAfterStep watches the
  host's room: guests' bodies are put beside the host, so dungeons, houses and halls are entered together); the guest
  works out its own room (`s.indoor` from roomAt in guestStep), is held by closed gates (`pushGates`), and explores on
  its own save (`stepExplore` in guestStep). The snapshot carries `newThings`: beasts walked by hand (own mounts, the
  herders' horses, the caravan's camels, a ridden waystation horse), `rd` (the host on horseback: the host's stand-in
  gets `rider` / `riderH`), `bt` (the host's boat, drawn by World.tsx MyBoat through `sim.hostBoat`, heaving in a
  squall), `dg` (the dungeon's run: gates, traps, HUD), `sand` (the caravan's sandstorm), `bm` (bosses' 红血 and nodes,
  read by the HUD as `bmN`). In a dungeon a guest's F (lever, crank, brazier) goes to the host as `use` and is done by
  the guest's body (`dgTouch(s, f)`); plates and eggs count for anyone in the party; the chest and the caravan pay the
  guests near through `sim.payGuests`. Not for guests yet: boarding the host's boat, riding, starting races / archery /
  the caravan / dives, chests, talking to folk; the swamp's air doesn't touch them; bosses learn only from the host.
  Test (two node processes through a local relay, two browser pages ran out of memory): `wrangler dev` in relay/ with
  scratch wr's wrangler (port 8787), then scratch co/host.mts and co/guest.mts (common.mts fakes `location` for ?relay=).
- 乡亲 / 人情事 / 家什 (owner: link everything up; the folk, the facilities and the houses were dull).
  好感 (`src/game/folkFavor.ts`, a leaf: `P.fv[name]` 0 to 100, tiers 生人 / 相识 10 / 熟络 30 / 交好 60 / 知己 100,
  `fvOff` a tenth off at 熟络 and a sixth at 知己 through play.ts `priceOf(s, id, seller)` / `buy(s, id, seller)`, the
  better of it and 声望 counts). `src/game/folk.ts`: tastes by body (`sortOf`, `LIKE_OWN`), `giveGift` (one a day,
  liked +12, monks and kids refuse wine), the first chat of a day +2, `tierUp` (相识: free 打听; 熟络: a gift back;
  交好: `HEART` card; 知己: keepsake `ks:<name>` (kind `quest`), titles at 5 / 15 知己), `greeting` (hour, weather,
  title, `worldRemark` from life.ts, which was never wired before), `chatPool` with `GOSSIP`. 打听: `tellRumor(s, kinds)`
  picks the nearest unfound chest / cave / view / wonder / den / rival / event / dungeon / gate / herb (by who asks,
  `newsKinds`), keeps `P.rum` (target in tx / tz, three days), sets the waypoint; 5 文 from strangers. 问路: `wayList`,
  `s.way` (cyan diamond on minimap and big map, a line in the HUD's 人情 box, cleared within 12 m). `folkNotice`
  (sim think, master folk): a slip as you pass every ~90 s from one who knows you, wants something or has an errand.
  人情事 (`src/game/errands.ts`): 18 chains `ERRANDS` (steps: talk `who`, `visit` (some at night), `give` / `pay` /
  `gain`; errand items `er_*` kind `quest`), `P.er` (step index, 99 done, three at once), offered by the giver once
  their tier ≥ `need`; rewards coins, xp, favour to all in it, 声望, titles, flags `done['er:'+flag]` that change the
  world (`errandPlan` in sim live(): the boys train with 赵铁臂 at dawn, 三只手 washes bowls at the noodle stall, 老叫花
  listens at the teahouse; `cryOf` in render/Calls.tsx: the troupe cries 《青石夜守》; `linesAfter`). HUD `ErrandTracker`,
  map marks 人 (`errandWays`, installed on the sim as `errandWays` / `errandAt` so folk.ts needn't import errands).
  家什 (`src/game/furnish.ts`): `furnNear` (nearest piece with something to do, in the piece's own frame; indoors a
  piece clearly nearer than the person takes F, sim near block) → Touch kind `furn` → `doFurn`: shelves (`BOOKS`,
  three 《天阙志》 pages: scholar, throne, 石伯's splat room anywhere inside → 书摊老夫子 takes them, title), stoves
  (panel `cook`, `DISHES` in economy.ts eaten from the bag with buffs; stoves added to tavern, inn, home), inn beds
  (12 / 6 文, free on a raid night, jianghu `sleep`), shrine altar (3 文: coins x1.15 today, `done.incense`, also 上上签),
  the throne (title), loom / workbench / desk / drawers (panel `chore`, once a day each), owners' chests at 知己
  (`CHESTS`), hens, the tavern's brew. Facilities: 听书 (`tellStory`: your chronicle's deeds in the storyteller's words
  and a rumour, 4 文, every quarter day; 铁嘴张, 张铁嘴, the square's 说书人), 划拳 (`quanThrow`, panel `quan`, 醉汉 / 酒客
  / 雷五 / 燕七), 求签 at the shrine's old monk (`drawLot` in ui/Dialog.tsx). Dialog: `FolkDialog` (hearts, menus
  gift / way / offer); panels in `ui/Folk.tsx`; codex tab 人情簿 (`PeopleBook`). Test hook `__T2_FOLK` (furnish.ts).
  Test: scratch folk/folk.mts (node: every errand end to end, every room's things reachable past the folk, favour
  tiers, rumours, the way, cooking, story, 划拳, greetings) and folk/folkui.cjs (built game).
- 土地公: the Tripo statue `public/props/prop-tudigong.glb` (render/Statue.tsx `Tudigong`) on the shrine room's plinth
  (Interiors) and in the shrine's niche outside (Places.tsx `ShrineGod`); 轮回 and 天魔窟 keep the old carved figure.
- 图鉴 as pictures (owner: all text, nobody reads it; `ui/Codex.tsx` `PicBook`, `Pic`, `facePic`, `bodyPic`): cards on
  a wall, dark shapes for what isn't found, a detail view with a big picture. Pictures in `public/codex/`: beasts
  `b-<kind>`, folk faces `p-npc-*` and bosses `boss-*` cut from the Tripo previews on the tripo-models branch, fish
  `cx-f-<id>` and treasures `cx-<id with dashes>` made for it on Tripo (Tripo names take no underscores), places
  `pl-<site id>` and wonders `w-<id>` round windows on the map. Scripts in scratch codex/: pull.py (previews → 384 px
  webp; `p` cuts a portrait round the head), places.py (map windows, needs sites.json from dump.mts). 人情簿 and the
  boss book show faces and bodies. Wonders are still map windows: software-rendered shots here came out dark and flat
  (scratch codex/shoot.cjs + shots.json from shots.mts, kept for a GPU), and Atlas text-to-image still says
  CREDITS_UNAVAILABLE (2026-12-05).
- Pictures everywhere (owner: less text): talks show the speaker's face (`dialog-face`, `facePic(model)` for folk and
  the three village NPCs); wares, gifts, the bag and the stove show each thing's picture (`itemPic` in ui/Codex.tsx:
  Tripo renders `public/codex/it-<id with _ and : as ->` made for it (scratch codex/items.tsv), fish and pearls from
  the codex, beasts for mounts, a keepsake shows its giver's face; materials and errand things get a seal with the
  first character). 组队: a guest talks to folk and uses a room's things on its own save (`guestFolk` in net/coop.ts;
  not the inn's bed, it would run the guest's clock away from the host's); guests run `stepErrands` / `stepWay` too.
  Test: scratch folk/guest.mts, codex/ui3.cjs (built game: face, wares, gift menu, bag, stove).

- 双人副本 天工阙 · 阴阳机关城 (owner: deep 3D co-op play, hard but possible): door north of 飞狐关 (`TW_DOOR` in
  twinLayout.ts, the Tripo gate, 阙 on the big map), the hall a room (theme `twin`, 36 x 200 m at `TW_AT`, cross walls
  at `GATE_Z`), layout `src/game/twinLayout.ts` (a leaf), logic `src/game/twin.ts`, the colossus `src/game/twinBoss.ts`,
  drawn by `render/Twin.tsx` (Tripo props `tg-*.glb`, bodies `foe-jia-yang/yin`, `ally-gongshu`, `giant-qianji`).
  Seals: each takes 阳 or 阴 off a pedestal (`run.seal`); a shielded automaton takes x0.2 from its own seal, x1.35 from
  the other; two of you on one foe within 0.7 s = 阴阳合击 (x1.8, stagger); T swaps seals standing close (`twSwap`,
  guests send `twswap`). Five stretches: 双生台, 齿轮廊 (gears carry bodies, `ventState` steam, `pendAngle` blades, pit
  floor -16 through sim floorAt → `twinFloor`, falls climb back at `checkpoint` -10%), ambush then two plates held by the
  right seals; 悬光桥 (F on the mirror's arm, walk round it: `mirA` follows your bearing, a detent locks it on the
  crystal, the bridge of light is solid while lit (`TW_LIVE`), 镇光傀 (`bodyScale` 1.55) cut the beam, crossbow turrets
  break in three swings, the winch (F) lets the drawbridge down, a hit stops it); 铜人阵 (three waves, shield bearers
  block blows from the front, then the core: carried slow with no blows (`twFilter`, `twSpd`), F throws it (to the other
  if ahead), automatons `focus` the carrier, into the socket); 千机殿 (hammer, sweep, beam swept across the hall that pillars
  stop and wear down, ricochet saws, a lock-on leap broken by three blows to its back, 双核: hit each side's core with
  the other seal within 2 s → kneel 7 s; missed → 核爆; phase 3 cores swap mid-window; the ring floor turns faster each
  phase; three lamps of life, a wipe restarts the fight). Alone, 公输灵 (`partnerThink`) does the other half: takes the
  other seal, grapples over the gears, stands the other plate, holds the mirror or crosses and works the winch, guards the
  carrier or carries, flanks, interrupts the lock, strikes her core. With a guest she stands aside. 联机: snapshot `tw`
  (`twSnap` / `twApply`), guests' F goes to the host (`twTouch` / `twDo` by their body), `twGuestStep` carries and holds the
  guest's own body. Rooms no longer slow everyone to a wade (physics treated the sea floor under the rooms as water).
  Tests: scratch twin/t/tw.mts (node bot, `MODE=hold` lets her hold the mirror; whole run ~6 min). Software rendering
  here crashes on the hall at normal sizes (too heavy for swiftshader): the look is checked on a real GPU only.
- 性能 / 画质 (owner: the Windows laptop ran it terribly; its Chrome is managed by an organisation, chrome://gpu blocked):
  `render/gfx.ts` reads the GPU the browser really draws with (WEBGL_debug_renderer_info: SwiftShader / llvmpipe / Basic
  Render = drawn on the CPU, `GFX.soft`; a Radeon / Intel built-in = `GFX.igpu`), keeps frame stats fed by Scene's loop
  (`gfxFrame`: fps, worst frame, sim ms, draw calls, triangles, shader programs, hitches over 70 ms), and a level 高 / 中 /
  低 picked by hand (localStorage `tq2_gfx`) or 自动 (CPU drawing starts at 低; four slow seconds step down, twenty fast ones
  back up, twice at most). 高: pixel ratio up to 1.75, 2048 shadows, bloom, bent air, MSAA; 中: ratio 1, 1024 shadows, bloom;
  低: ratio 0.75, no shadows, no post pass (the renderer does ACES itself, `PlainTone`). F9 shows the panel (`ui/Perf.tsx`),
  opened by itself when drawn on the CPU, with what to do. Level listeners (`useGfx`) re-render only on a change; the
  panel has its own (`usePerfPanel`). The start screen's sign-in box is `position: fixed` (`.acct-wrap`): inside the corner
  box it was squeezed to the button's width with its fields pushed off the top.
- 联机 2026-12 (owner: guests stuck, moves failing, no outfit, lag, couldn't see the host's bosses and ambushers): a
  guest's body is the guest's to walk (`in` carries p / v / by / sq; host `placeGuests` eases it there) except in the
  host's own moves of it (`hostMoves`: knocked, down, cast, stunned, rooted: `seq` bumps and the guest follows `meAt`);
  the guest's own act runs on and ends locally (it used to stay in a roll or a hit for good) and a move the host runs
  on it only shows (`run.net`: sim physics skips its move / land hooks, they threw every frame). Snapshot `me[slot]`:
  seq, mp, cooldowns, holds. Host keeps presses 0.45 s (`wantAtk`, `wantCast`); the guest holds R itself. Looks:
  `lookOf` / `cleanWorn`, hello and `look` messages, key rows carry `worn` (Rig dresses any body with `worn`; online
  players carry it in the presence's `g`). Rows near guests only; far ones and townsfolk every third tick (guest eases
  with their speed, benches after 0.7 s unseen). Also sent: beasts near guests, 奇遇 (`wev`), war (posts, raid, hunt),
  broken jars (`bk`), speech (`bub`) and notices (`nt`). Heartbeat timer, `who` to re-hello a dropped guest, bye on
  pagehide. 队友指引: render/Team.tsx (tags through walls, `team.follow` drives the way), Hud TeamBox, minimap and big
  map marks. Test: scratch co/ (relay.mjs with LAG, host.mts + guest.mts KIND=wanderer|hero, vhost / vguest for the
  ambush and a boss).
- 联机 kept together (owner: two players sometimes ended in two worlds): the room is kept per tab in sessionStorage
  `tq2_coop` (`resumeCoop` in App: the host reopens the same letters, a guest rejoins), a host's pagehide is a soft
  `bye` (guests wait 90 s saying hello every 3 s), hello carries `BUILD` and the older side reloads itself
  (`updateSelf`, once per 3 min), relay.ts retries for ever (a failed connect may only fire `error`, or hang: both
  retry), the HUD's 队伍 box turns yellow when you're not in one world. Rows also carry statuses and the kit's body
  marks (`xs`), and the kit's `pets` / `dots` go to guests. Test: scratch co/multi.mjs (host + two guests in node,
  32 checks a run: standing, running, ambush, moves of both books, den boss, giant, 奇遇, raid, a room, host hidden,
  host / guest restart, relay drop; kill tsx by process group or an old host lives on) and co/mixed.cjs (one real
  page plus a node peer; the page eats ~5 GB here, one at a time).
- 联机 on a long line (owner: China with a VPN to a friend in the UK, the guest often stuck): the host moves a guest's
  body only when knocked down, dead, frozen, pulled or in a move that carries it (`hostMoves`: `CARRY_OLD`, kit
  `kitCarries`); light hits, stuns, roots and standing moves leave it the guest's (each hit used to drag the guest back
  to where the host last had it). The sequence bumps only when the host takes over or moved the body; a reconnect's
  hello keeps the guest walking; a small host move is a 0.3 s glide (`easeT`), only past 4 m a jump. Test: scratch
  co/multi.mjs with LAG=140 JITTER=120 (relay.mjs keeps order), ONLY=fight (a den fight, guests running circles:
  stuck time, distance, snaps); stop leftovers with scratch/clean.sh (a `[n]peer` pattern in your own command line
  kills your shell).
- 联机 guests roam alone (owner: guests couldn't use 传送阵): a guest lights gates on its own save and travels by itself
  (guestStep: `stepGates`, `gateAt` touch, `travel` with `netGuest` rules). On the host the land wakes round any guest
  as round you: `sim.guestBodies` (kept by coop), `watcher(f)` (bandits go by the nearest of you and the guests,
  `roomOf`), folk life and beasts use `watchDist`. Giants still wake only for the host. The host takes into a room only
  guests within 60 m of its door. Test: scratch co/multi.mjs ONLY=gate (a guest through a gate into a far den alone).
- 书法字 (owner: the summit's lettering looked cheap): `render/brush.ts` loads two calligraphy fonts (OFL, Ma Shan Zheng 楷
  `TQKai`, Zhi Mang Xing 行 `TQXing`) cut down to the characters used (`tools/fonts/build.sh`: chars from place names,
  chapter names, the calendar and fixed words in `tools/fonts/chars.mts`; add new title words there and rerun, needs
  pip fonttools brotli and the ttf files in /tmp/fonts from github.com/google/fonts ofl/). `boardTex` (what Gudao's
  `textTex` now returns) draws every carved board in the brush hand, cut and gilded, and redraws once the fonts load.
  Chapter cards use TQKai; a note with `grand: true` (雪岭之巅, 寒钟记) shows its title big and gilded.
- 雪岭之巅 (owner: make it grand, people 打卡 there; `render/Summit.tsx`, layout `SUM*` in snowmap.ts, solids in
  SNOW_PARTS): a stone terrace on the top (`SUM_Y`, frame `SUM`, +z to where the path arrives), stairs and a balustrade,
  the 摩崖 on the west with the inscription baked by `tools/fonts/inscription.py` (public/textures/summit-inscription.jpg),
  the 寒钟 in its frame with a striking log, a 鼎 with incense, lanterns, the cairn and flags, the boundary stele. The
  path's last bend was steeper than MAX_SLOPE (the 4 m ground grid packs the rise into two short stretches), so a
  straight stone stair `SUM_CLIMB` (天梯) climbs from the path's fifth last point; world.ts `climbTops` lifts each step
  clear of the ground and the slope rule in sim physics no longer stops a body that is standing on built steps.
- 雪岭 · 寒钟记 (owner: the mountain's story was one fight; `src/game/hanzhong.ts`): from 守山人, `P.done.hz` 1..6, 99:
  beat 苦寒 (he tells of the bell, twin of 天阙's), the lake (影阁 men, then stand 6 s on the hole: 寒钟撞木 `hz_log`),
  the 风口 (寒鸮 flees at 35%), the bell (F: nails pulled, the log hung, rung; the vision card; 寒鸮 comes when the card
  is closed), the summit fight, back to the warden (600 文, 寒钟佩 `c8`, title 鸣钟人). After that F rings the bell
  any time; the first ring of a day keeps the cold off 5 min. Bodies benched last in the Sim (`makeHanzhong`, mode
  `saga`); F at the bell through `sim.hzTouch` / `hzRing` (play.ts doesn't import it). HUD through snowRouteStatus
  (only on the mountain). Sound `templeBell`. Test: scratch hz/hz.mts (terrace walk, rock, balustrade, every step).
- 雪岭's boulders are solid now (owner: walking through rocks): world.ts `snowBoulders()` is where they lie, the
  renderer draws the same list, the bigger ones are round posts in BUILDINGS.
- 拍照 · 打卡 (owner: people come to 雪岭之巅 to 打卡; L): `ui/PhotoMode.tsx` (panel, drag / wheel / WASD / Q E camera,
  filters, frames 题字 / 卷轴 / 无框, 视野, 隐藏自己, Space shoots, result with 保存图片, the album and the 打卡 list),
  `render/photo.ts` (state `photo`, filters as colour matrices so the live CSS filter and the saved pixels agree,
  `drawFrame`, `compose`, the album in localStorage `tq2_album`, 40 small copies), Scene.tsx `photoCamera` (never into the
  ground or out of a room) and `PhotoCapture` (useFrame priority 2: reads the canvas right after the composer drew it;
  at 低 it draws the frame itself since a positive priority stops r3f's own render), `game/photo.ts` (`photoPlace`: a
  room, the nearest 图鉴 site, else the land; `photoDate`; `checkIn`: the first picture at a site is its 打卡,
  `done['card:<id>']`, 20 文, titles 到此一游 3 / 踏遍青山 10 / 丹青行客 25 / 江湖画卷 45). Alone the world holds still while
  the camera is out; in a party it runs on. Numbers, speech, slips, name tags and the quest beam stay out of pictures.
  Test: scratch hz/photo.cjs (built game: L, HUD gone, world still, filter, shot read back, 打卡, album, close).
- 世界模型 (owner 2026-12: deep fixes for 穿模 and 卡顿, "bring world model ideas in"; write-up in docs/world-model.md):
  one model of the world that drawing, physics and the camera all read. Rocks: `src/game/rocks.ts` `worldRocks()` is
  where all 6400 lie (Terrain.tsx draws exactly these); `pushOutOfRocks` (sim physics, a body goes round a rock too tall
  to step onto), `rockTop` (floorAt: small rocks are stepped onto, a dome), `inRock` (Scene's camera boom, events'
  okSpot, sagas' spots). 雪岭's canyon ice (`canyonCrystals` in snowmap.ts) and boulders are solid posts too.
  Simulation LOD (`Sim.markDormant`): a benched body does nothing (timers, think, physics, acts all skip it); one more
  than 150 m from you and every guest, at rest, not chasing, not in a move or a story's / pool's `mode`, isn't moved;
  bodies push each other through a 1 m grid (`pushCells`) instead of every pair. Sim cost per frame went from 3.2 to
  3.7 ms to 0.9 to 1.75 ms (scratch wm/simprof.mts). Video memory (`render/texcap.ts`): every model's textures are
  scaled down as it loads (your own kinds of body 2048 / 1024 at 低, other bodies 1024 / 512 at 低, props 1024 / 512);
  all models' textures were about 5 GB decoded. A body on the bench loads its model the first time it's called up
  (Rig `wanted`); each body file's clips are built once and shared (`CLIPS`). Shaders: `Warmup` (Scene) runs
  `compileAsync` at 3 / 15 / 45 s, and production builds don't ask the driver for shader errors
  (`checkShaderErrors = false`: the question blocked the main thread on every compile). Profiles: scratch wm/prof.cjs
  (built game, CPU profile while running).
- 江湖传 (owner: much more story; `src/game/sagas.ts`): stories as data run by one engine, steps `talk` (a folk by
  name: the line shows in their talk menu), `visit` (a spot, `night` only after 19:00), `stand` (hold a spot n seconds),
  `fight` (men called out when you're within 30 m, done when they're down or the leader runs at `flee`). Progress
  `P.done['sg:<id>']` (1.., 99), `sg:last` for the HUD; bodies benched last in the Sim (`makeSagas`, one set per fight,
  mode `saga`); HUD `SagaTracker`, minimap violet diamonds, big map 传. Stories: 宫墙夜行 (长公主 · 萧清徽, Lv 12, court:
  玄素, 顾老, an ambush on road 1, 霍铮, the gate at night), 老钓的网 (渔翁 · 老钓: the old net at night, 水寇, 芦花驿,
  the son found), 风雨桥上的琴声 (阿朵, Lv 18: 龙公, the bridge, 瘴林, 血蛊门), 塞上烽烟 (秦烈, Lv 20: 阿木古, the dead
  horse, 马匪 (秃鹫 runs), 敖包). Add one: a new entry in SAGAS (names must match ALL_FOLK). Test: scratch wm/sagas.mts.
- 加载和诊断 (owner 2026-12: the Windows laptop in China sat on a black page, then ran badly): index.html has a `#boot`
  loading screen (title, bar, seconds; a VPN hint at 20 s, an error hint if a script fails, a GPU hint if shaders take
  long) that stays until the world is ready (`render/boot.ts`: the main scene isn't drawn and the sim holds still until the models near you are
  in, 20 s at most, and `warm(scene)` built every shader through compileAsync into a linear target like the post pass;
  App wraps `gl.render`; the start screen hides it with `bootHide`; webdriver and `__T2_NOBOOT` skip it; test scratch
  boot/boot.cjs). vite `manualChunks` splits node_modules into `three` and `vendor` so the game's own chunk is smaller.
  Far bodies rest (`markDormant`: test scratch wm/lod.mts). 诊断: F9 panel → 发送诊断 (`net/diag.ts` `sendDiag`, also sent by
  itself once after a minute of bad frames: `watchDiag`) posts a snapshot (GPU, level, fps, worst frame, sim ms, draw
  calls, programs, hitches, long tasks, memory, screen, UA, where you stand, the last 120 s) to the hub
  `/api/diag/put` (table `diag`, 20 an hour per ip, last 300 kept) and shows a 诊断码. This container can't reach
  workers.dev, so read them with `gh workflow run diag.yml -R sonic-1108/tianque2 -f code=<码>` (or `-f n=5` for the
  latest) and `gh run view <id> --log`. The hub must be deployed for it (t2-relay.yml).
- 大江湖同一时辰 (owner 2026-12: online, a friend had night while he had day): signed in to the hub (`SHARED.on`, set by
  net/world.ts), the hour, season, festival and weather follow one clock read from the wall clock (`sharedNow`,
  `alignShared` moves worldT to the shared place in the year, weather spells by a hashed quarter-day slot in
  `stepWeather(..., shared)`); the day count stays each save's own. Sleep doesn't skip time while shared. A 联机 guest
  follows its host as before.
- Bodies that never load (owner: everyone stayed a capsule on a slow line from China): `loadModel` retries a failed glb
  (2 / 5 / 10 / 20 s), a body whose borrowed clip files fail still shows with what it has, a failed body tries again
  every 30 s.
- 换装和传送不卡 (owner 2026-12: changing clothes and 传送阵 hitched): `render/boot.ts` `prepare(obj)` uploads a thing's
  textures (`gl.initTexture`) and builds its shaders (compileAsync) before it's shown: Rig does it for every new body
  before `setModel`, and new outfit pieces stay hidden until theirs are built. `arrive()` after a jump (gates.ts travel
  and sim's door in / out set `sim.arrive`): the screen stays black and the world still (alone; a party runs on), the
  scene isn't drawn (App's gl.render wrap reads `HOLD.on`) until loads near you settle (4.5 s at most) and the scene is
  warmed (5 s at most). Headless skips it unless `__T2_HOLDTEST`; `__T2_HOLDST` is the state. outfit.ts `bodyPoints` is
  kept per body geometry (the 60000 vertex walk ran on every change of hat or cloak). Test: scratch /tmp-style hold.cjs
  (player model, outfit swap and its pieces shown, a jump held and released).
- 流式加载 · 先糊后清 (owner 2026-12: in at once with your own body, what's in sight first, blurry first then sharp,
  free what you left): `tools/lite/lite.mjs` makes `public/models/lo/` and `public/props/lo/` (textures 256 px jpeg,
  simplify to a quarter within 0.002 error, clips resampled, meshopt) and `public/models/anim/` (clips alone, rotations
  as shorts). Rerun after adding or changing a glb (it redoes only newer files). `render/stream.ts`: one download queue,
  4 at a time, nearest to you first (prio read when a slot frees, so after a jump the new place goes first); only the
  fetch waits, parsing is after. Rig: body from `lo:`, borrowed clips from `anim:` (a 404 there means no clips, a 404 on
  `lo:` falls back to the full file), the full file's textures swapped on (`sharpen`) for your own body at once and for
  bodies within 35 m, back to light (`blur`) past 90 m, the full textures freed 30 s after nobody wears them. Props
  (World `loadProp`) light first, full textures after on the shared materials. Boot waits only for your own body
  (`STREAM.playerReady`, 12 s at most) and 8 s of shader warmup; a jump waits for bodies within 40 m (`STREAM.ready`).
  Geometry stays the light copy's (close to the full within the error bound). `__T2_STREAM` for tests.
  The sharp tier is `mid/` (the light body with 1024 webp textures, about a fifth of the full file; lite.mjs makes it), the
  full file only where there's no mid. boot.ts `warm` polls programs itself (three's compileAsync threw on a material
  with no program and never settled).
- 兵器重做 (owner 2026-12: the seven houses' weapons looked flat; each must swing with its own light): Tripo props
  `public/models/w-hd-{jian,cleaver,knife,dagger,imperial,case,crane}.glb` (quality max, slimmed to ~30k tris, 1024 webp;
  axes in weapons.ts `PW.hd*`, the case laid by `caseHD`); the old built weapon is held until the new one loads.
  `render/weaponLook.ts` `SIG` per body file: the steel lit from its own texture in the house colour (`signHeld`, all
  bodies), a breathing halo along the player's blade that flares on a cut (`sigHalo`, `sigFlare`), motes drifting off it
  and the house's flourish on every new cut (`sigMotes`, `sigSwing` from Juice; mote / flourish borrowed from
  forgedLook). A forged weapon outshines it. Not yet looked at on a real GPU: the grip and blade direction of each.
- 品级 (owner 2026-12: every house its one kind of weapon; tiers 自制 / 青铜 / 白银 / 黄金; from foes' elements at the
  forge, or found; a 散人 at most 白银): the 铸兵 stages are now tiers kept as n = 1, 2, 3, 5 (mats.ts `STAGES` names, the
  4th hidden, `TIERS`, `nextTier` / `prevTier`; an old 四阶 parses as 黄金 and `settleWeapons` rewrites its id). Names are
  tier · element word · the house's kind (`fwName` uses `formOf(house)`: one kind per house, 散人 剑). Upgrade = reforge the
  one below; swap among owned in the atlas / bag. Everyone without a forged weapon gets a 自制 of their house's element at
  load. 拾荒 `scavWeapon(s, q)` (forge.ts): jars / crates / barrels 2.5% (q 0), chests 45% / caves 70% (q 1 / 2), the
  dungeon's daily haul (q 3); a find no better than the line you own is broken down for its stuff. Look: `TIER_METAL`
  (rough iron, bronze, bright silver, gold) in forgedLook, halo and pulse from 白银, 异象 at 黄金. Test: /tmp-style tier.mts.
- 穿模巡检 (owner 2026-12: "详细的跑穿模这个事情，当个事办好"): what's drawn against what's solid, everywhere people stand.
  Audit: scratch /tmp/t/clip.cjs (built game, every area of `auditAreas()` in src/game/auditAreas.ts: village, dens,
  places, towns, court, 天阙, 雪岭, outer pieces, gates; upward rays on a 2 m grid from the ground through a body's
  height, a hit where `__T2_SOLID(x, z)` (sim.ts) says nothing solid stands is a clip, grouped by what was hit:
  Builder meshes carry `userData.built` (their material), props `userData.file`, instanced flora / rocks / lanterns /
  fire / herbs a `userData.tag` and are skipped). Fixes from it: the stockade's solid covers its plank walk; haystacks,
  house barrels and crates, the hay cart, the gate doors, the trial tower's platform, every 传送阵's four lamp pillars
  (gates.ts `addSolids`), stone lanterns (court, towns, 天阙) are solid; den tents are two round posts along their
  length, watchtowers four big round posts (a flat box face stopped men dead, scratch /tmp/den3.mts 107/111).
  Props measured: `tools/propocc.mts` writes src/game/propocc.json (each prop in 32 x 32 columns, 32 height bands);
  world.ts `occPass` turns columns outside a prop's box (or in an open prop) whose surface fills half a metre or more of
  0.55 to 1.7 m over the ground into round posts (thin layers are floors and steps, left alone). Skipped: tg-*, boats,
  the bridge, the wheel, the stage, carts, pavilions (raised floors), 飞狐关's gate (its doors stand in the road).
  Rerun propocc after adding a prop. Village went from 115 clip spots to 4, towns' houses to 0. Left: low steps and
  floors under 0.6 m (feet sink a little), 天阙's front stairs, the ruin's low rubble.
- 首领巢穴 (owner 2026-12: the bosses mustn't stand about on open ground; underground, in valleys, in the sky):
  `src/game/lairs.ts` (a leaf: `LAIRS`, door behind each camp `lairDoor`, the arena's ring of walls `lairWalls`, door
  pieces `lairDoorParts` solid in world.ts BUILDINGS), each a room of interiors.ts (theme `lair`, appended last, rect
  wider than the arena for the camera, only the ring is solid). `src/game/lairPlay.ts`: `toLairs` (last in the Sim
  constructor) moves the den's boss, its adds and helpers into the lair (giants by `room`, plain bosses `mode: 'tower'`);
  `stepLairs` says where the boss is once the camp's men are down, and shows the lair's card the first time in.
  地下: 血傀窟 (雷彪), 鲸骨海窟 (鲸王). 山谷: 寒月谷 (啸月天狼), 黑风峡 (拓跋烈), 瘴母谷 (乌桑). 天上: 悬空铜台 (镇阙铜人),
  苍狼鹰台 (赫连铁穹). Drawn by `render/Lairs.tsx` (LairScene through Interiors, LairDoors through LandPlay); big map 地 谷 天.
  伪帝 (天阙), 苦寒 (ice cave), 天魔 (cave), 河蛟 (river), 千机 (天工阙) were already off open ground. Test: scratch /tmp/lair.mts.
  召唤 (owner: nothing points at the bosses; each is called out its own odd way): a boss waits benched (hidden, not
  counted) until its lair's rite (`RITES` in lairs.ts, run by lairPlay.ts `riteTouch` / `riteDo`, F through play.ts
  Touch kind `rite`): 血傀窟 four bone candles lit with your blood within 25 s; 寒月谷 stand 8 s on the frozen pond at
  night; 悬空铜台 three bells in the day's order (`bellOrder`, read on the plaque); 苍狼鹰台 a 马奶酒 into the obo's bowl;
  黑风峡 pull five spears; 瘴母谷 burn three nests; 鲸骨海窟 three conches within 30 s. Beaten (6 s after) or left alone
  60 s, it goes back to the dark. Ways in are marked on the big map only once come upon (`done['lairf:<id>']`, within
  18 m); the first time in shows the lair's card with its hint. 联机: a guest's F goes to the host as `use` and the
  host runs the rite by the guest's body; the moon counts any party body on the pond. Things in the arenas are solid
  (`lairSolids`: same hash `lhash` as the drawing). Drawn: render/Lairs.tsx (`RiteThings`, rock skin texture, smooth
  cliffs, boulders kept outside the ring). Test: scratch /tmp/rite.mts (every rite), /tmp/co (host + guest processes
  through tools/relay-local.mjs on 8799; the guest lights the candles).
- 画质 2026-12 (owner: everything looked like mosaic): the auto level had dropped to 低 (0.45 of the real pixels on a
  1.65 screen) because loading stalls and a window held back by the browser (frames once a second) counted as slow.
  Now: the first 40 s, loading and held-back seconds are not judged; a named card of its own (`strongGpu`: NVIDIA,
  Radeon RX, Arc, Apple M Pro/Max/Ultra) never drops below 中 by itself; 高 draws up to pixel ratio 2 (1.6 without
  such a card), 中 up to 1.4. On such a card near bodies wear their full file: shape (geometry swapped by
  stream.ts `sharpen(..., geo)`) and 2048 textures (texcap). Safari / a base MacBook keep the light copies.
- 兼容: `.github/workflows/compat.yml` opens the live site on GitHub's Mac (WebKit, Chrome) and Windows (Edge, Chrome)
  machines (`tools/compat/compat.cjs`: errors, what it draws with, a new game, a picture as an artifact; inputs `only`
  and `query`, e.g. shaderdebug=1 turns the driver's shader checks back on). The machines draw in software, so a new
  game doesn't get far; it's for errors. Safari there lost its WebGL context (a program that wouldn't link, then
  context lost, then a crash in a null context): App now listens for webglcontextlost / restored and reloads (after
  two losses it starts at 低, after four it stops and says so).
- 慢线路下载 (2026-12, seen in the owner's pane from China: about 50 KB/s, the first bytes of a body 10 s after the
  headers, some downloads never finishing): stream.ts `fetchBytes` reads the body itself and gives up on a download
  with no first bytes in 45 s or no new bytes in 25 s (no headers in 40 s), three tries; `__T2_STREAMST.stalls` counts
  them. (A hung download used to hold one of the queue's four slots for good; with 12 s limits files were cut off
  again and again, so keep them generous.) index.html preloads the 散人's light body and its two clip files beside
  the scripts. The game script is 1.8 MB gzipped (about 40 s there): a mirror in China (Aliyun OSS / CDN) is the real fix.
- 职业精简 (owner 2026-12: too many houses, too rough): eleven to pick, 天阙 1's seven plus 剑客 枪王 琴师 御兽师. Dropped as too
  like one of the seven: 双刀客 (狂刃), 弓手 机关师 (暗器), 拳师 气宗 (梵音), 毒宗 (影刃), 符师 (天子 / 地仙): out of `HEROES`
  (so out of the start screen, 散人's book, 转职), bodies and portraits deleted (git history has them), named in `RETIRED`.
  Their moves stay in moves2.ts: 四方's outlaws, 天工阙's automatons and 公输灵 use them. An old save of one picks again
  at the start screen (`dropRetired`: level, things, story kept, points back). Don't add houses unless asked.
- 换衣服后动不了 (owner 2026-12, found at last): `ui.open` stayed true with nothing open (an effect with dependencies read
  sim.game after its render), so keys and clicks were dropped. It's now set on every render. Test: scratch /tmp/wardall2.cjs
  (pretends to be an RTX card so the full model path runs, changes every outfit, closes, walks; `__T2_UI`).
- 加载 (owner 2026-12-22: "载入你的角色" 70 s): Spark (2.7 MB) had been in the first download all along through a static import
  of ./Realm; it's lazy now (Interiors.tsx). Measured data (propocc, realmData, mapdata) sit in a `data` chunk of their own.
  First code download 1.25 MB gzipped (was 2.2). Every glTF goes through the one queue (`render/qloader.ts` QLoader; never a
  bare GLTFLoader). The 散人 stands in with `anim/core-wanderer.glb` (tools/lite/coreanim.mjs, rerun if shadowblade's clips
  change), the rest of his clips join later (`put` early / full in Rig). index.html preloads what you wore last (`tq2_boot`).
  `sw.js` (tools/sw.js + vite.config.ts keepOnDisk, started by net/keep.ts once the queue is quiet) keeps every file on disk by
  its hash: a second visit downloads nothing. Test: scratch /tmp/slow.cjs (50 KB/s, first and second visit): 127 → 84 s, 11 s.
- 挑枪 · 浮空连击 (owner 2026-12-22: throw him up, leap after him, cut him in the air; must ask for skill; no cut later than X s
  after the last; `src/game/juggle.ts`, HUD `JuggleBar`): 挑枪 hits → `sim.jug` (phase up / leap / air / slam), Space leaps, left button
  one cut at a time, window 0.9 → 0.36 s, early press 抢拍 (two in a row or four in all: 乱了), gold stretch 68 to 88 % of the window
  x1.5, 挑枪 again slams. Foe held by st.stun and act 'down', `held` cancels gravity. Bosses 9 cuts at most, giants not at all; host
  and solo only (a guest's lift throws as before). Best in done['jug:best'], title 一枪挑天 at 12. Test: scratch /tmp/jug.mts
  (mashing 1 cut, steady hands 15 to 20, shaky 5 to 10).
- 寒寺 (owner: beating 苦寒 was the end of that lovely cave; `src/game/hansi.ts`, `render/Hansi.tsx`, panel `hansi` in ui/Games.tsx):
  after he falls he sits in his right mind till the day turns. 续灯 (fire from the ding to five lamps, stand still when the wind blows,
  冰傀 after the 2nd and 4th, a page of the temple's last night each; then timed rounds), 照影 (your own body and moves as a boss
  that learns; first win 冰心: cold x0.6, ice breaks at 7 presses), 论武 nine 重 (`rearmGiant`; wind from the 4th). Progress done.hs*.
  Host and solo only. Test: scratch /tmp/hs.mts (every lamp, the timer, the shadow, nine bouts, leaving, the next day).
