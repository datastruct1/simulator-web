# 流程.docx 与当前核心 bunkering 差异（本轮范围）

| 项目 | 流程.docx | 当前核心定义 | 差异/处理 |
|---|---|---|---|
| 甲醇链顺序 | V1002→M1004→M1003→M1002→软管2→M1602→V1602→M1102 | `inletTags.bunkering` 同顺序，包含 Rg002 | 一致；核心边编号按当前实现 |
| 氮气链顺序 | M1101→V1601→M1601→软管1→M1001→M1006→V1001 | `ventTags` 同顺序，包含 Rg001 | 一致 |
| 软管编号 | 软管1/2 | Rg001/Rg002 | 按批准映射 |
| 设备边界 | 加注站、储罐、集中处理 | source/T101/GASBOUND | source 与 GASBOUND 不是可操作 businessId，保持边界未定义 |
| C1702 / M102 | 本文档出现 | 当前 bunkering 核心链未包含 | 文档/WPF 差异；不猜测替换 |
| 泵/发动机 | 本流程未写 | 当前 bunkering stages 也未写 | 一致 |
| 开度 | 仅“路径”语义，未给百分比 | 核心 boolean active | 未定义比例，使用布尔开关 |

## WPF 核对

WPF 业务源码中能找到 C1702（`Simulator.Library/Services/DeviceManager/氮气间.cs`）和 B205 文本（`AddPartView.xaml` / `FuelSiloPartView.xaml`）；未在 WPF Main View 源码中找到独立 M102、B101、B104 设备位号。B205/B104 仅发现文本/界面标签，不能当作核心可操作设备；本轮不新增猜测映射。
