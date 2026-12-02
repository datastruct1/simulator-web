# 加注两页管段证据审计

早期 18/37、11/24 未找到逐段历史快照，不能把差值当作可辨识的 25 个新增 pipeId。下面逐段核对 63 个实际绘制段（含重复键及无候选段）。候选来自 Revolution `frontend/data/pipe-edge-map.json` v3 的 `pages[页面][pipeId]`，该表本身不视为证明。路由证据为旧 Web `src/data/piping.generated.json` 的 `routes[i].segments[j]`（零基），按现有 `src/data/piping.ts` 的已核对别名/规则读取；直接条目优先于别名，端点与沿绘制方向必须唯一，同边并列则全部退回。核心列是逻辑候选，不代表物理端口。

| 页面 / 场景节点 | pipeId | 候选设备对 | coreEdgeId（前缀即 processId） | 旧路由证据 | 判定 |
|---|---|---|---|---|---|
| bunkering / bunkering-pipe-1 | 250 | V1609 → H1243 | bunkering-purge.pipe.inlet.6 | — | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering / bunkering-pipe-2 | 251 | V1609 → H1243 | bunkering-purge.pipe.inlet.6 | routes[73].segments[4] H1243→V1609 (28, 反) | 保留 |
| bunkering / bunkering-pipe-3 | 1756445132569 | D1604 → V1609 | bunkering-purge.pipe.inlet.7 | routes[69].segments[0] V1609→D1604 (1756445132569, 反) | 保留 |
| bunkering / bunkering-pipe-4 | 29 | V1603 → Rg001 | — | routes[111].segments[0] Rg001→V1603 (29, 反)；routes[112].segments[2] V1603→Rg001 (29, 反)；routes[115].segments[0] Rg001→M1601 (29, 反)；routes[116].segments[2] M1601→Rg001 (29, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-5 | 253 | M1601 → Rg001 | bunkering.pipe.vent.3、bunkering-purge.pipe.vent.3 | routes[115].segments[2] Rg001→M1601 (30, 反)；routes[116].segments[0] M1601→Rg001 (30, 反) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering / bunkering-pipe-6 | 254 | M1601 → V1601 | bunkering.pipe.vent.2、bunkering-purge.pipe.vent.2 | routes[79].segments[0] V1601→M1601 (31, 反) | 保留 |
| bunkering / bunkering-pipe-7 | 255 | V1601 → M1101 | bunkering.pipe.vent.1、bunkering-purge.pipe.vent.1 | routes[78].segments[1] M1101→V1601 (32, 反) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-pipe-8 | 256 | Rg002 → V1604 | — | routes[113].segments[0] Rg002→V1604 (34, 正)；routes[114].segments[3] V1604→Rg002 (34, 正)；routes[117].segments[0] Rg002→M1602 (34, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-9 | 257 | D1604 → M1602 | bunkering-purge.pipe.inlet.8 | routes[70].segments[3] D1604→M1602 (35, 正)；routes[117].segments[2] Rg002→M1602 (35, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering / bunkering-pipe-10 | 258 | M1602 → V1602 | bunkering.pipe.inlet.6、bunkering-purge.pipe.inlet.9 | routes[74].segments[0] M1602→V1602 (40, 正) | 保留 |
| bunkering / bunkering-pipe-11 | 259 | V1602 → M1102 | bunkering.pipe.inlet.7、bunkering-purge.pipe.inlet.10 | routes[75].segments[0] V1602→M1102 (36, 正) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-pipe-12 | 260 | D1604 → V1609 | bunkering-purge.pipe.inlet.7 | routes[69].segments[1] V1609→D1604 (37, 反) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-pipe-13 | 262 | D1604 → V1609 | bunkering-purge.pipe.inlet.7 | routes[69].segments[2] V1609→D1604 (39, 反) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-hose-1 | 1756445276570 | — | — | routes[70].segments[0] D1604→M1602 (1756445276570, 反) | 退回：无候选证据 |
| bunkering / bunkering-pipe-14 | 263 | D1604 → M1602 | bunkering-purge.pipe.inlet.8 | routes[70].segments[2] D1604→M1602 (33, 正)；routes[113].segments[1] Rg002→V1604 (33, 正)；routes[114].segments[2] V1604→Rg002 (33, 正)；routes[117].segments[1] Rg002→M1602 (33, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering / bunkering-pipe-15 | 265 | M1102 → V1602 | bunkering.pipe.inlet.7、bunkering-purge.pipe.inlet.10 | routes[75].segments[1] V1602→M1102 (42, 反) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-pipe-16 | 267 | M1601 → Rg001 | bunkering.pipe.vent.3、bunkering-purge.pipe.vent.3 | routes[115].segments[1] Rg001→M1601 (44, 反)；routes[116].segments[1] M1601→Rg001 (44, 反) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering / bunkering-pipe-17 | 268 | Rg001 → V1603 | — | routes[111].segments[2] Rg001→V1603 (45, 正)；routes[112].segments[0] V1603→Rg001 (45, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-18 | 269 | V1603 → Outdoor@V1603 | — | routes[5].segments[0] V1603→Outdoor@V1603 (46, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-19 | 270 | V1603 → Outdoor@V1603 | — | routes[5].segments[1] V1603→Outdoor@V1603 (47, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-20 | 8270 | Outdoor@V1604 → V1604 | — | routes[6].segments[1] V1604→Outdoor@V1604 (747, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-21 | 271 | Rg002 → V1604 | — | routes[113].segments[2] Rg002→V1604 (49, 正)；routes[114].segments[1] V1604→Rg002 (49, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-22 | 272 | Rg002 → V1604 | — | routes[113].segments[3] Rg002→V1604 (50, 正)；routes[114].segments[0] V1604→Rg002 (50, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-23 | 273 | V1604 → Outdoor@V1604 | — | routes[6].segments[0] V1604→Outdoor@V1604 (48, 正) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-24 | 274 | V1608 → D1502 | — | routes[58].segments[3] D1502→V1608 (51, 反)；routes[66].segments[2] D1501→V1608 (51, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-25 | 1756477657 | Outdoor@V1608 → V1608 | — | routes[67].segments[0] V1608→Outdoor@V1608 (1756477657, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-26 | 276 | — | — | routes[120].segments[0] MethanolSource→V1605 (53, 反) | 退回：无候选证据 |
| bunkering / bunkering-pipe-27 | 277 | V1501 → V1605 | — | routes[54].segments[0] V1605→V1501 (54, 反)；routes[121].segments[0] V1605→V1502 (54, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-28 | 278 | — | — | — | 退回：无候选证据 |
| bunkering / bunkering-pipe-29 | 279 | — | — | — | 退回：无候选证据 |
| bunkering / bunkering-pipe-30 | 1754740755 | M1101 → V1601 | bunkering.pipe.vent.1、bunkering-purge.pipe.vent.1 | routes[78].segments[0] M1101→V1601 (41, 正) | 退回：同核心边存在更强证据或并列，不能唯一绑定 |
| bunkering / bunkering-pipe-31 | 261 | — | — | — | 退回：无候选证据 |
| bunkering / bunkering-pipe-32 | 1756444190569 | — | — | — | 退回：无候选证据 |
| bunkering / bunkering-pipe-33 | 1756445276570 | — | — | routes[70].segments[0] D1604→M1602 (1756445276570, 反) | 退回：无候选证据 |
| bunkering / bunkering-pipe-34 | 266 | V1603 → Rg001 | — | routes[111].segments[1] Rg001→V1603 (43, 反)；routes[112].segments[1] V1603→Rg001 (43, 反) | 退回：加注/扫气无核心边 |
| bunkering / bunkering-pipe-35 | 1755596840 | M1602 → D1604 | bunkering-purge.pipe.inlet.8 | routes[70].segments[1] D1604→M1602 (1755597240, 反) | 保留 |
| bunkering / bunkering-pipe-36 | 1755486886 | V1603 → Outdoor@V1603 | — | routes[5].segments[2] V1603→Outdoor@V1603 (1755656357, 正)；routes[6].segments[2] V1604→Outdoor@V1604 (1755656357, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-1 | 1754907654432 | Outdoor@V1001 → V1001 | — | routes[3].segments[0] V1001→Outdoor@V1001 (1755764967347, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-2 | 1756445531570 | V1001 → M1006 | bunkering.pipe.vent.6、bunkering-purge.pipe.vent.6 | routes[81].segments[0] M1006→V1001 (1756445531570, 反) | 保留 |
| bunkering-front / bunkering-front-pipe-3 | 1756445413574 | M1006 → M1001 | bunkering.pipe.vent.5、bunkering-purge.pipe.vent.5 | routes[80].segments[1] M1001→M1006 (1756445413574, 反) | 保留 |
| bunkering-front / bunkering-front-pipe-4 | 1756445628569 | M1006 → M1001 | bunkering.pipe.vent.5、bunkering-purge.pipe.vent.5 | routes[80].segments[0] M1001→M1006 (1756445628569, 反)；routes[105].segments[3] M1005→M1001 (1756445628569, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering-front / bunkering-front-pipe-5 | 271432 | M1001 → Rg001 | bunkering.pipe.vent.4、bunkering-purge.pipe.vent.4 | routes[107].segments[0] M1001→Rg001 (271432, 正)；routes[108].segments[0] Rg001→M1001 (271432, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering-front / bunkering-front-pipe-6 | 29 | V1603 → Rg001 | — | routes[111].segments[0] Rg001→V1603 (29, 反)；routes[112].segments[2] V1603→Rg001 (29, 反)；routes[115].segments[0] Rg001→M1601 (29, 反)；routes[116].segments[2] M1601→Rg001 (29, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-7 | 1755764815355 | — | — | routes[2].segments[0] MethanolSource→V1002 (1755764815355, 正) | 退回：无候选证据 |
| bunkering-front / bunkering-front-pipe-8 | 1756445944577 | M1003 → M1002 | bunkering.pipe.inlet.3 | routes[103].segments[1] M1003→M1002 (1756445944577, 正)；routes[106].segments[3] M1005→M1002 (1756445944577, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering-front / bunkering-front-pipe-9 | 1756445796569 | V1002 → M1004 | bunkering.pipe.inlet.1 | routes[101].segments[0] V1002→M1004 (1756445796569, 正) | 保留 |
| bunkering-front / bunkering-front-pipe-10 | 1756445831570 | M1004 → M1003 | bunkering.pipe.inlet.2 | routes[102].segments[0] M1004→M1003 (1756445831570, 正) | 保留 |
| bunkering-front / bunkering-front-pipe-11 | 1756445909569 | M1003 → M1002 | bunkering.pipe.inlet.3 | routes[103].segments[0] M1003→M1002 (1756445909569, 正) | 保留 |
| bunkering-front / bunkering-front-pipe-12 | 1755764821355 | M1002 → Rg002 | bunkering.pipe.inlet.4 | routes[109].segments[0] M1002→Rg002 (1755764821355, 正)；routes[110].segments[0] Rg002→M1002 (1755764821355, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering-front / bunkering-front-pipe-13 | 34 | Rg002 → V1604 | — | routes[113].segments[0] Rg002→V1604 (34, 正)；routes[114].segments[3] V1604→Rg002 (34, 正)；routes[117].segments[0] Rg002→M1602 (34, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-14 | 1755764700344 | — | — | routes[4].segments[0] NitSource→V1004 (1755764700344, 正) | 退回：无候选证据 |
| bunkering-front / bunkering-front-pipe-15 | 1756445413573 | V1004 → M1005 | — | routes[104].segments[0] V1004→M1005 (1756445413573, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-16 | 1756445413571 | M1005 → M1001 | — | routes[105].segments[0] M1005→M1001 (1756445413571, 正)；routes[106].segments[0] M1005→M1002 (1756445413571, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-17 | 1756445413572 | M1005 → M1001 | — | routes[105].segments[1] M1005→M1001 (1756445413572, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-18 | 52 | Outdoor@V1608 → V1608 | — | routes[67].segments[1] V1608→Outdoor@V1608 (52, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-19 | 1705854637 | Outdoor@V1608 → V1608 | — | routes[67].segments[1] V1608→Outdoor@V1608 (52, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-20 | 1755766291346 | M1001 → M1005 | — | routes[105].segments[2] M1005→M1001 (1755766291346, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-21 | 1755766317349 | M1002 → M1005 | — | routes[106].segments[1] M1005→M1002 (1755766317349, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-hose-1 | 1755766317349 | M1002 → M1005 | — | routes[106].segments[1] M1005→M1002 (1755766317349, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-pipe-22 | 162455 | M1002 → M1005 | — | routes[106].segments[2] M1005→M1002 (1755766325346, 反) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-hose-2 | 1756445628569 | M1006 → M1001 | bunkering.pipe.vent.5、bunkering-purge.pipe.vent.5 | routes[80].segments[0] M1001→M1006 (1756445628569, 反)；routes[105].segments[3] M1005→M1001 (1756445628569, 正) | 退回：旧路由端点或方向不唯一/无有效条目 |
| bunkering-front / bunkering-front-hose-3 | 34 | Rg002 → V1604 | — | routes[113].segments[0] Rg002→V1604 (34, 正)；routes[114].segments[3] V1604→Rg002 (34, 正)；routes[117].segments[0] Rg002→M1602 (34, 正) | 退回：加注/扫气无核心边 |
| bunkering-front / bunkering-front-hose-4 | 1705854637 | Outdoor@V1608 → V1608 | — | routes[67].segments[1] V1608→Outdoor@V1608 (52, 反) | 退回：加注/扫气无核心边 |
