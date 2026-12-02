# 甲醇加注流程路径（流程.docx 样板）

来源：`docs/reference/流程.md` 第 13–17 行。顺序按文档箭头；“软管 1/2”按已批准映射 Rg001/Rg002。核心边为设备对查找结果；未解析设备对标为未定义，不补猜。

## 甲醇链（流程步骤）

| 序号 | 文档设备/节点 | businessId | 核心边（相邻设备对） | 状态 |
|---:|---|---|---|---|
| 1 | 加注站 | source | `source → V1002` | 核心边界/未定义 |
| 2 | 阀门 | V1002 | `bunkering.pipe.inlet.2`（V1002→M1004） | 核心 |
| 3 | 阀门 | M1004 | `bunkering.pipe.inlet.3`（M1004→M1003） | 核心 |
| 4 | 阀门 | M1003 | `bunkering.pipe.inlet.4`（M1003→M1002） | 核心 |
| 5 | 阀门 | M1002 | `bunkering.pipe.inlet.5`（M1002→Rg002） | 核心 |
| 6 | 软管 2 | Rg002 | `bunkering.pipe.inlet.6`（软管→M1602） | 核心/连接状态门控 |
| 7 | 阀门 | M1602 | `bunkering.pipe.inlet.7`（M1602→V1602） | 核心 |
| 8 | 阀门 | V1602 | `bunkering.pipe.inlet.8`（V1602→M1102） | 核心 |
| 9 | 阀门 | M1102 | `bunkering.pipe.tank-in` | 核心边界 |
| 10 | 甲醇储罐 | T101 | 末端边界 | 核心边界 |

## 氮气回气链（流程步骤）

| 序号 | 文档设备/节点 | businessId | 核心边 | 状态 |
|---:|---|---|---|---|
| 1 | 甲醇储罐 | T101 | `bunkering.pipe.vent.8` 起点边界 | 核心边界 |
| 2 | 阀门 | M1101 | `bunkering.pipe.vent.2` | 核心 |
| 3 | 阀门 | V1601 | `bunkering.pipe.vent.3` | 核心 |
| 4 | 阀门 | M1601 | `bunkering.pipe.vent.4` | 核心 |
| 5 | 软管 1 | Rg001 | `bunkering.pipe.vent.5` | 核心/连接状态门控 |
| 6 | 阀门 | M1001 | `bunkering.pipe.vent.6` | 核心 |
| 7 | 阀门 | M1006 | `bunkering.pipe.vent.7` | 核心 |
| 8 | 阀门 | V1001 | `bunkering.pipe.gas-boundary` | 核心边界 |
| 9 | 集中处理 | GASBOUND | 末端边界 | 未定义设备 |

## 设备开关原则

演示只操作文档列出的阀门、泵、发动机；软管连接状态单独门控，未连接时跨软管边不导通。文档未给出比例开度，核心按布尔开关；没有可靠边或外部边界的段保持空管。
