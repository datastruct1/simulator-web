const sceneSwitchIds = [
  "A1201",
  "A1701",
  "B11",
  "B12",
  "C01",
  "C1201",
  "C1401",
  "C1701",
  "C1702",
  "D1101",
  "D1201",
  "D1202",
  "D1203",
  "D1207",
  "D1208",
  "D1411",
  "D1412",
  "D1421",
  "D1422",
  "D1501",
  "D1502",
  "D1603",
  "D1604",
  "Engine01",
  "Engine02",
  "FanForPit1ABackup",
  "FanForPit2ABackup",
  "FanForPit7ABackup",
  "FanFor燃料准备间",
  "FanFor燃料隔离空仓通风系统",
  "FuelStation",
  "H1201",
  "H1230",
  "H1231",
  "H1241",
  "H1242",
  "H1243",
  "H1301",
  "H1302",
  "H1401",
  "H1402",
  "H1403",
  "H1404",
  "H1405",
  "H1406",
  "H1411",
  "H1412",
  "H1421",
  "H1422",
  "H1423",
  "H1432",
  "H1442",
  "H1501",
  "H1502",
  "H1503",
  "H1710",
  "H1711",
  "H1712",
  "HE101",
  "HE401",
  "M1001",
  "M1002",
  "M1003",
  "M1004",
  "M1005",
  "M1006",
  "M1101",
  "M1102",
  "M1201",
  "M1301",
  "M1302",
  "M1601",
  "M1602",
  "NC1101",
  "P1001",
  "P101",
  "P102",
  "P201",
  "P202",
  "P401",
  "P402",
  "Rg001",
  "Rg002",
  "Rg003",
  "V1001",
  "V1002",
  "V1004",
  "V1101",
  "V1102",
  "V1201",
  "V1202",
  "V1203",
  "V1205",
  "V1206",
  "V1207",
  "V1210",
  "V1214",
  "V1231",
  "V1232",
  "V1301",
  "V1302",
  "V1303",
  "V1304",
  "V1401",
  "V1402",
  "V1403",
  "V1404",
  "V1501",
  "V1502",
  "V1503",
  "V1601",
  "V1602",
  "V1603",
  "V1604",
  "V1605",
  "V1606",
  "V1608",
  "V1609",
  "V1701",
  "V1702",
  "V1703"
];
const INITIAL_STATIC_MEASUREMENTS = Object.freeze({ "T101.level": null, "T102.level": null, "glycol.temperature": null });
function keepMeasurements(values) {
  return values;
}
const key = (node, port) => JSON.stringify([node, port]);
const object = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const fields = (v, allowed) => Object.keys(v).every((k) => allowed.includes(k));
function validateTopology(input) {
  const errors = [];
  if (!object(input) || !fields(input, ["schemaVersion", "nodes", "edges"]) || input.schemaVersion !== 1 || !Array.isArray(input.nodes) || !Array.isArray(input.edges)) return ["Invalid topology envelope"];
  if (input.nodes.length > 60 || input.edges.length > 120) return ["Topology size limit exceeded"];
  const nodes = /* @__PURE__ */ new Map(), edges = /* @__PURE__ */ new Set();
  for (const raw of input.nodes) {
    if (!object(raw) || !fields(raw, ["id", "kind", "ports", "routes", "businessId", "medium", "driven"]) || typeof raw.id !== "string" || !raw.id || !["source", "sink", "junction", "valve", "hose", "pump"].includes(String(raw.kind)) || !Array.isArray(raw.ports) || !raw.ports.length || raw.ports.some((p) => typeof p !== "string" || !p) || new Set(raw.ports).size !== raw.ports.length || nodes.has(raw.id)) {
      errors.push("Invalid or duplicate node");
      continue;
    }
    const n = raw;
    nodes.set(n.id, n);
    if (n.driven !== void 0 && (n.kind !== "source" || typeof n.driven !== "boolean")) errors.push(`Invalid drive: ${n.id}`);
    if (["valve", "hose", "pump"].includes(n.kind) && (typeof n.businessId !== "string" || !n.businessId)) errors.push(`Missing business ID: ${n.id}`);
    if (n.kind === "source" && (typeof n.medium !== "string" || !n.medium)) errors.push(`Missing source medium: ${n.id}`);
    if (n.routes !== void 0) {
      if (!Array.isArray(n.routes)) errors.push(`Invalid routes: ${n.id}`);
      else for (const r of n.routes) if (!object(r) || !fields(r, ["from", "to"]) || typeof r.from !== "string" || typeof r.to !== "string" || !n.ports.includes(r.from) || !n.ports.includes(r.to) || r.from === r.to) errors.push(`Invalid route: ${n.id}`);
    }
  }
  for (const raw of input.edges) {
    if (!object(raw) || !fields(raw, ["id", "from", "to", "medium"]) || typeof raw.id !== "string" || !raw.id || edges.has(raw.id) || typeof raw.medium !== "string" || !raw.medium || !object(raw.from) || !object(raw.to) || !fields(raw.from, ["node", "port"]) || !fields(raw.to, ["node", "port"])) {
      errors.push("Invalid or duplicate edge");
      continue;
    }
    edges.add(raw.id);
    for (const end of [raw.from, raw.to]) if (typeof end.node !== "string" || typeof end.port !== "string" || !nodes.get(end.node)?.ports.includes(end.port)) errors.push(`Invalid endpoint: ${raw.id}`);
  }
  return errors;
}
function resolveTopology(input, devices) {
  const errors = validateTopology(input);
  if (errors.length) throw Error(errors.join("; "));
  const t = input;
  const arcs = [];
  for (const e of t.edges) arcs.push({ from: key(e.from.node, e.from.port), to: key(e.to.node, e.to.port), edge: e.id, medium: e.medium, driven: false });
  for (const n of t.nodes) {
    if (["valve", "hose", "pump"].includes(n.kind) && devices[n.businessId] !== true) continue;
    for (const r of n.routes ?? []) arcs.push({ from: key(n.id, r.from), to: key(n.id, r.to), driven: n.kind === "pump" });
  }
  const sinkPorts = new Set(t.nodes.filter((n) => n.kind === "sink").flatMap((n) => n.ports.map((p) => key(n.id, p))));
  const media = new Map(t.edges.map((e) => [e.id, /* @__PURE__ */ new Set()]));
  const paths = [];
  let budget = 1e4;
  for (const source of t.nodes.filter((n) => n.kind === "source")) for (const port of source.ports) {
    const queue = [{ at: key(source.id, port), path: [], visited: /* @__PURE__ */ new Set([key(source.id, port)]), driven: source.driven === true }];
    while (queue.length) {
      if (--budget < 0) throw Error("Topology traversal budget exceeded");
      const current = queue.shift();
      if (current.driven && sinkPorts.has(current.at)) paths.push({ medium: source.medium, edges: current.path });
      for (const a of arcs) {
        if (a.from !== current.at || a.medium && a.medium !== "*" && a.medium !== source.medium) continue;
        if (current.visited.has(a.to)) {
          if ((current.driven || a.driven) && a.to === key(source.id, port) && current.path.length && a.edge) {
            media.get(a.edge).add(source.medium);
            paths.push({ medium: source.medium, edges: [...current.path, a.edge] });
          }
          continue;
        }
        if (a.edge) media.get(a.edge).add(source.medium);
        queue.push({ at: a.to, path: a.edge ? [...current.path, a.edge] : current.path, visited: /* @__PURE__ */ new Set([...current.visited, a.to]), driven: current.driven || a.driven });
      }
    }
  }
  const flowing = /* @__PURE__ */ new Set();
  for (const path of paths) if (path.edges.every((id) => media.get(id).size === 1)) for (const id of path.edges) flowing.add(id);
  return Object.freeze(Object.fromEntries(t.edges.map((e) => {
    const m = Object.freeze([...media.get(e.id)].sort());
    return [e.id, Object.freeze({ media: m, filled: m.length === 1, flowing: flowing.has(e.id), conflict: m.length > 1 })];
  })));
}
const nitrogen = ["V1701", "C1701", "V1702", "H1710", "H1242", "H1243"];
const branches = {
  "ship-inerting": [{ id: "ship.inlet", name: "船载惰化进罐支路", medium: "nitrogen", sourceLabel: "氮气供应", sinkLabel: "T101", valves: [...nitrogen, "V1609", "D1604", "M1602", "V1602", "M1102"], evidence: "wpf-gate", physicalFlow: false }],
  "supply-aux": [
    { id: "supply.auxiliary.p101", name: "备机 P101 支路", medium: "methanol", sourceLabel: "T101", sinkLabel: "供应管路（参考边界）", valves: ["V1102", "M1201", "V1201", "D1201", "V1203", "V1206", "V1207", "C1201"], pump: "P101", mustClose: ["M1301", "M1302"], evidence: "user-confirmed", physicalFlow: false },
    { id: "supply.auxiliary.p102", name: "备机 P102 支路", medium: "methanol", sourceLabel: "T101", sinkLabel: "供应管路（参考边界）", valves: ["V1102", "M1201", "V1202", "D1202", "V1203", "V1206", "V1207", "C1201"], pump: "P102", mustClose: ["M1301", "M1302"], evidence: "user-confirmed", physicalFlow: false }
  ],
  "supply-main": [
    { id: "supply.p101.engine01", name: "P101 → Engine01", medium: "methanol", sourceLabel: "T101", sinkLabel: "Engine01（参考边界）", valves: ["V1102", "M1201", "V1201", "D1201", "V1203", "V1206", "V1207", "V1231", "M1301"], pump: "P101", evidence: "user-confirmed", physicalFlow: false },
    { id: "supply.p101.engine02", name: "P101 → Engine02", medium: "methanol", sourceLabel: "T101", sinkLabel: "Engine02（参考边界）", valves: ["V1102", "M1201", "V1201", "D1201", "V1203", "V1206", "V1207", "V1232", "M1302"], pump: "P101", evidence: "user-confirmed", physicalFlow: false },
    { id: "supply.p102.engine01", name: "P102 → Engine01", medium: "methanol", sourceLabel: "T101", sinkLabel: "Engine01（参考边界）", valves: ["V1102", "M1201", "V1202", "D1202", "V1203", "V1206", "V1207", "V1231", "M1301"], pump: "P102", evidence: "user-confirmed", physicalFlow: false },
    { id: "supply.p102.engine02", name: "P102 → Engine02", medium: "methanol", sourceLabel: "T101", sinkLabel: "Engine02（参考边界）", valves: ["V1102", "M1201", "V1202", "D1202", "V1203", "V1206", "V1207", "V1232", "M1302"], pump: "P102", evidence: "user-confirmed", physicalFlow: false }
  ],
  "supply-purge": [
    { id: "supply-purge.engine01", name: "Engine01 扫气支路", medium: "nitrogen", sourceLabel: "氮气供应", sinkLabel: "T101（参考边界，端口待核）", valves: [...nitrogen, "H1412", "D1411", "H1301"], via: ["Engine01"], evidence: "user-confirmed", physicalFlow: false },
    { id: "supply-purge.engine02", name: "Engine02 扫气支路", medium: "nitrogen", sourceLabel: "氮气供应", sinkLabel: "T101（参考边界，端口待核）", valves: [...nitrogen, "H1422", "D1421", "H1302"], via: ["Engine02"], evidence: "user-confirmed", physicalFlow: false }
  ],
  "recovery-waste": [{ id: "recovery.waste.wpf-state", name: "废液回收（WPF 工况设备组）", medium: "waste-liquid", sourceLabel: "WPF 废液回收.json", sinkLabel: "T102", valves: ["V1501", "D1501", "H1503", "V1403", "C1701", "V1701", "V1402", "H1710", "V1605", "V1702", "V1404", "H1242", "V1502", "D1502", "P201", "P202"], evidence: "wpf-gate", physicalFlow: false }],
  "shore-discharge": [
    { id: "discharge.p201", name: "P201 排岸支路", medium: "waste-liquid", sourceLabel: "T102", sinkLabel: "岸端", valves: ["H1501", "V1501", "D1501", "V1608", "Rg003"], pump: "P201", evidence: "old-web-candidate", physicalFlow: false },
    { id: "discharge.p202", name: "P202 排岸支路", medium: "waste-liquid", sourceLabel: "T102", sinkLabel: "岸端", valves: ["H1502", "V1502", "D1502", "V1608", "Rg003"], pump: "P202", evidence: "old-web-candidate", physicalFlow: false }
  ],
  cooling: [{ id: "cooling.secondary", name: "冷水支路", medium: "cold-water", sourceLabel: "冷水供应", sinkLabel: "冷水支路末端", valves: ["H1401", "H1402"], inlets: ["H1401"], outlets: ["H1402"], pump: "P402", primary: ["V1401", "V1402", "V1403", "P401"], evidence: "user-confirmed", physicalFlow: false }],
  heating: [{ id: "heating.secondary", name: "热水支路", medium: "hot-water", sourceLabel: "热水供应", sinkLabel: "热水支路末端", valves: ["H1403", "H1404", "H1405", "H1406"], inlets: ["H1403", "H1404"], outlets: ["H1405", "H1406"], pump: "P402", primary: ["V1401", "V1402", "V1403", "P401"], evidence: "user-confirmed", physicalFlow: false }]
};
const sceneEquipment$1 = {
  "bunkering": ["V1609", "V1601", "V1602", "V1603", "V1604", "V1608", "M1601", "M1602", "D1603", "D1604", "V1605", "V1606", "Pm61", "Pm62", "Do201", "Do202", "Do203", "P1001", "P1002"],
  "bunkering-purge": ["V1609", "V1601", "V1602", "V1603", "V1604", "V1608", "M1601", "M1602", "D1603", "D1604", "V1605", "V1606", "Pm61", "Pm62", "Do201", "Do202", "Do203", "P1001", "P1002", "FuelStation", "ShoreTank", "Pm63", "Pm64", "Rg001", "Rg002", "Rg003"]
};
function sceneEquipmentIds(processId) {
  return [...sceneEquipment$1[processId] ?? []];
}
function branchEquipment(processId) {
  return [...new Set((branches[processId] ?? []).flatMap((b) => [...b.pump ? [b.pump] : [], ...b.valves, ...b.primary ?? []]))];
}
const branchNodeId = (b, businessId) => `${b.id}.${businessId}.${businessId === "M1301" ? "engine01" : businessId === "M1302" ? "engine02" : ""}`;
function branchNodes(b, sourceAvailable) {
  return [{ id: `${b.id}.source`, kind: "source", ports: ["out"], medium: b.medium, driven: sourceAvailable }, ...b.valves.map((businessId) => ({ id: branchNodeId(b, businessId), businessId, kind: businessId === "Rg003" ? "hose" : /^P\d+$/.test(businessId) ? "pump" : "valve", ports: ["in", "out"], routes: [{ from: "in", to: "out" }] })), { id: `${b.id}.boundary`, kind: "sink", ports: ["in"] }];
}
function branchEdges(b) {
  const nodes = branchNodes(b, false);
  return nodes.slice(0, -1).map((n, i) => ({ id: `${n.id}.downstream`, from: { node: n.id, port: "out" }, to: { node: nodes[i + 1].id, port: "in" }, medium: b.medium }));
}
function branchSegmentPairs(b) {
  const edges = branchEdges(b);
  const tags = [void 0, ...b.valves, void 0];
  return edges.map((edge, index) => Object.freeze({ edgeId: edge.id, fromTag: tags[index], toTag: tags[index + 1] }));
}
function processBranches(processId, devices, sourceAvailable, options = {}) {
  return (branches[processId] ?? []).map((b) => {
    const mustCloseViolations = (b.mustClose ?? []).filter((tag) => devices[tag] === true);
    const drive = (b.pump ? devices[b.pump] === true : true) && (b.primary?.every((t) => devices[t] === true) ?? true) && mustCloseViolations.length === 0;
    const gatesOpen = b.valves.every((tag) => devices[tag] === true);
    const nodes = branchNodes(b, sourceAvailable);
    const edges = branchEdges(b);
    const stopped = options.running === false;
    const closed = stopped ? Object.fromEntries(b.valves.map((tag) => [tag, false])) : devices;
    const resolved = resolveTopology({ schemaVersion: 1, nodes, edges }, closed);
    const preserve = stopped && options.preserveFillOnStop === true;
    const segments = sourceAvailable && (gatesOpen && drive && !stopped || preserve) ? Object.fromEntries(Object.entries(resolved).map(([id, v]) => [id, Object.freeze({ ...v, flowing: !stopped && v.flowing })])) : Object.fromEntries(edges.map((e) => [e.id, Object.freeze({ media: Object.freeze([]), filled: false, flowing: false, conflict: false })]));
    const end = segments[edges.at(-1).id];
    return { id: b.id, name: b.name, source: b.sourceLabel, destination: b.sinkLabel, medium: b.medium, evidence: b.evidence, physicalFlow: false, pump: b.pump, mustClose: b.mustClose, mustCloseViolations: Object.freeze(mustCloseViolations), mergeAt: b.mergeAt, segments, flowing: end?.flowing === true, filled: Object.values(segments).some((v) => v.filled) };
  });
}
const AMBIENT_OXYGEN_PERCENT_VV = 21.5;
function initialOxygen(sensorId) {
  if (!["Do201", "Do202", "Do203"].includes(sensorId)) throw new RangeError("Unknown sensor");
  return Object.freeze({ sensorId, valuePercentVv: AMBIENT_OXYGEN_PERCENT_VV, updateCutOff: false });
}
function nextOxygen(reading, inertingActive, inertingComplete2, elapsedSeconds, ratePerSecond = 0.03) {
  if (!["Do201", "Do202", "Do203"].includes(reading.sensorId) || !Number.isFinite(reading.valuePercentVv) || reading.valuePercentVv < 0 || reading.valuePercentVv > 100 || typeof reading.updateCutOff !== "boolean" || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0 || !Number.isFinite(ratePerSecond) || ratePerSecond < 0 || typeof inertingActive !== "boolean" || false) throw new RangeError("Invalid oxygen state, phase, or rate");
  if (reading.updateCutOff) return Object.freeze({ ...reading });
  if (!inertingActive || elapsedSeconds === 0) return Object.freeze({ ...reading });
  const value = 3 + (reading.valuePercentVv - 3) * Math.exp(-ratePerSecond * elapsedSeconds);
  return Object.freeze({ ...reading, valuePercentVv: value });
}
const group = (name, equipment2, evidence = "handbook", order = "group") => Object.freeze({ name, equipment: Object.freeze(equipment2), evidence, order });
const process = (p) => Object.freeze({ ...p, stages: Object.freeze(p.stages), notes: Object.freeze(p.notes) });
const processes = Object.freeze([
  process({ id: "ship-inerting", name: "船载惰化", medium: "氮气", direction: "船载惰化通路（具体端点待核）", stages: [group("手动阀", ["V1701", "V1702", "V1609", "V1602"]), group("其他阀", ["C1701", "H1710", "H1242", "H1243", "D1604", "M1602", "M1102"])], completion: "unconfirmed", notes: ["图示待核；用户氧浓度规则不等同流程完成判据"] }),
  process({ id: "shore-inerting", name: "岸载惰化", medium: "氮气", direction: "岸载惰化通路（具体端点待核）", stages: [group("依次开启手动阀", ["V1004", "V1603", "V1604"], "ppt-text", "sequence"), group("其他阀", ["M1005", "M1001", "M1002"], "ppt-text")], completion: "unconfirmed", notes: ["软管连接要求来自PPT正文；具体软管图未核"] }),
  process({ id: "bunkering", name: "甲醇加注", medium: "甲醇", direction: "加注站→甲醇储罐；储罐→集中处理", stages: [group("甲醇路径", ["V1002", "M1004", "M1003", "M1002", "Rg002", "M1602", "V1602", "M1102"], "handbook", "sequence"), group("氮气路径", ["M1101", "V1601", "M1601", "Rg001", "M1001", "M1006", "V1001"], "handbook", "sequence")], completion: "unconfirmed", notes: ["流程.docx：两条路径按箭头顺序；软管1=Rg001、软管2=Rg002；文档未定义比例开度。"] }),
  process({ id: "bunkering-purge", name: "加注扫气", medium: "氮气", direction: "氮气站→罐体→气体回收", stages: [group("手动阀", ["V1701", "V1702", "V1001", "V1609", "V1601", "V1602"], "ppt-text"), group("其他阀", ["M1101", "M1102", "C1701", "H1710", "H1242", "H1243", "M1006", "M1001", "M1601", "M1602"], "ppt-text"), group("最后开启", ["D1604"], "ppt-text")], completion: "unconfirmed", notes: ["PPT描述三小时；与模拟时钟的关系待确认"] }),
  process({ id: "supply-aux", name: "甲醇供应备机", medium: "甲醇", direction: "供应管路热准备（支路待核）", stages: [group("手动阀", ["V1102", "V1203", "V1206", "V1207", "V1231", "V1232"])], completion: "unconfirmed", notes: ["备机括号支路及前置矛盾待核；不自动启动泵"] }),
  process({ id: "supply-main", name: "甲醇供应主机", medium: "甲醇", direction: "供应管路→发动机", stages: [group("手动阀", ["V1102", "V1201", "V1203", "V1206", "V1207", "V1231", "V1232", "V1401", "V1402", "V1403"]), group("其他阀", ["M1201", "D1201", "M1301", "M1302", "H1403", "H1404", "H1405", "H1406"]), group("泵", ["P101", "P401"]), group("发动机", [])], completion: "unconfirmed", notes: ["用户确认手册 V1002 为 V1102 笔误，主机路径采用 V1102；泵与发动机位号仍按图转述，未核"] }),
  process({ id: "supply-purge", name: "供应后扫气", medium: "氮气", direction: "氮气→供应管路", stages: [group("手动阀", ["V1701", "V1702"]), group("其他阀（差异项未定）", ["C1701", "H1242", "H1301", "H1302", "H1422", "D1421", "H1412", "D1411"])], completion: "unconfirmed", notes: ["H1701/H1710及H1243冲突未裁决"] }),
  process({ id: "recovery-waste", name: "废液回收", medium: "废液", direction: "污水井/集液盘→T-102", stages: [group("手动阀", ["V1501", "V1502", "V1605"]), group("其他阀", ["H1423", "H1503", "D1501", "H1502", "D1502", "H1231", "H1230"]), group("回收泵", ["P201", "P202"])], completion: "unconfirmed", notes: ["各支路配对待核，设备清单不代表全开"] }),
  process({ id: "shore-discharge", name: "废液排岸", medium: "废液", direction: "T-102→岸端", stages: [group("手动阀", ["V1502", "V1608", "V1501"]), group("其他阀", ["H1502", "D1502", "H1501", "D1501"]), group("排岸泵", ["P201", "P202"])], completion: "unconfirmed", notes: ["软管与支路配对待核，停止流动不代表消除残留"] }),
  process({ id: "cooling", name: "水乙二醇降温", medium: "水乙二醇", direction: "主路循环→冷却支路", stages: [group("主路", ["V1401", "V1402", "V1403", "P401"]), group("冷却支路", ["H1401", "H1402", "P402"])], completion: "unconfirmed", notes: ["支路图待核，目标温度未给出"] }),
  process({ id: "heating", name: "水乙二醇升温", medium: "水乙二醇", direction: "主路循环→加热支路", stages: [group("主路", ["V1401", "V1402", "V1403", "P401"]), group("加热支路", ["H1403", "H1404", "H1405", "H1406", "P402"], "ppt-text")], completion: "unconfirmed", notes: ["目标温度未给出"] })
]);
function initialSensors() {
  return Object.freeze({ Do201: initialOxygen("Do201"), Do202: initialOxygen("Do202"), Do203: initialOxygen("Do203") });
}
function advanceSensors(s, processId, devices, inventory, pressure, dt) {
  if (!Number.isFinite(dt) || dt < 0 || dt > 3600) throw new RangeError("Invalid tick duration");
  const shipPath = processId === "ship-inerting" && pressure && ["V1701", "V1702", "C1701", "H1710", "H1242", "H1243", "V1609", "D1604", "M1602", "V1602", "M1102"].every((x) => devices[x] === true);
  const shoreShared = processId === "shore-inerting" && pressure && ["V1004", "M1005"].every((x) => devices[x] === true);
  const shoreGas = shoreShared && ["M1001", "Rg001", "V1603"].every((x) => devices[x] === true);
  const active = { Do201: shipPath, Do202: shoreGas, Do203: false };
  return Object.freeze(Object.fromEntries(["Do201", "Do202", "Do203"].map((id) => [id, nextOxygen(s[id], active[id], false, dt, 0.03)])));
}
function initialManualProcedure(processId) {
  if (!processes.some((p) => p.id === processId)) throw Error("Unknown process");
  return Object.freeze({ processId, step: 0, lastBusinessId: null, violations: Object.freeze([]), complete: false });
}
function applyManualProcedureEvent(state, businessId, active) {
  const def = processes.find((p) => p.id === state.processId);
  const sequential = def.stages.filter((s) => s.order === "sequence").flatMap((s) => s.equipment);
  const violations = [...state.violations];
  if (active && sequential.includes(businessId)) {
    const expected = sequential[state.step];
    if (businessId !== expected) violations.push(`expected ${expected ?? "none"}, got ${businessId}`);
  }
  const step = active && sequential[state.step] === businessId ? state.step + 1 : state.step;
  return Object.freeze({ processId: state.processId, step, lastBusinessId: businessId, violations: Object.freeze(violations), complete: false });
}
const equipmentIds = /* @__PURE__ */ new Set([...sceneSwitchIds, ...processes.flatMap((p) => p.stages.flatMap((s) => s.equipment)), ...processes.flatMap((p) => branchEquipment(p.id)), "Rg001", "Rg002", "Rg003", "T101", "Engine01", "Engine02", "C1201", "D1202", "P102", "V1232", "M1302", "V1202", "C1201", "H1423", "H1231", "H1230", "V1605"]);
const freeze = (activeProcess, pressure, devices, inventory, sensors, measurements, procedureState, events) => Object.freeze({ activeProcess, pressure, devices: Object.freeze(devices), inventory: Object.freeze(inventory), sensors, measurements, procedureState, events: Object.freeze(events.map((e) => Object.freeze(e.type === "started" && e.preset ? { ...e, preset: Object.freeze({ ...e.preset }) } : { ...e }))) });
const initialRuntime = () => freeze(null, false, {}, {}, initialSensors(), INITIAL_STATIC_MEASUREMENTS, null, []);
function isDeviceAllowedForProcess(processId, businessId) {
  const flow = processes.find((p) => p.id === processId);
  return Boolean(flow?.stages.some((stage) => stage.equipment.includes(businessId)) || branchEquipment(processId).includes(businessId) || sceneEquipmentIds(processId).includes(businessId) || ["Rg001", "Rg002", "Rg003", "T101", "Engine01", "Engine02", "P101", "P102", "C1201"].includes(businessId));
}
function dispatch(state, command) {
  const seq = state.events.length + 1;
  let event;
  if (command.type === "start") {
    if (state.activeProcess) throw Error("Stop active process before starting another");
    if (!processes.some((p) => p.id === command.processId)) throw Error("Unknown process");
    if (command.processId === "manual") throw Error("Manual mode has no process topology");
    if (command.statePolicy !== "preserve" && command.statePolicy !== "reset" && command.statePolicy !== "preset") throw Error("Explicit state policy required");
    if (command.statePolicy === "preset" && (!command.preset || Object.entries(command.preset).some(([k, v]) => !equipmentIds.has(k) || typeof v !== "boolean"))) throw Error("Invalid preset");
    if (command.statePolicy !== "preset" && command.preset !== void 0) throw Error("Unexpected preset");
    event = command.statePolicy === "preset" ? { seq, type: "started", processId: command.processId, statePolicy: "preset", preset: Object.freeze({ ...command.preset }) } : { seq, type: "started", processId: command.processId, statePolicy: command.statePolicy };
  } else if (command.type === "device") {
    const allowed = command.origin === "free-manual" || state.activeProcess !== null && (command.origin === "manual" || command.origin === "demo" && isDeviceAllowedForProcess(state.activeProcess, command.businessId));
    if (typeof command.active !== "boolean" || !["manual", "demo", "free-manual"].includes(command.origin) || !equipmentIds.has(command.businessId) || !allowed) throw Error("Invalid device command for process");
    event = { seq, type: "device-changed", businessId: command.businessId, active: command.active, origin: command.origin };
  } else if (command.type === "pressure") {
    if (!state.activeProcess || typeof command.active !== "boolean") throw Error("Invalid pressure command");
    event = { seq, type: "pressure-changed", active: command.active };
  } else if (command.type === "inventory") {
    if (!state.activeProcess || command.businessId !== "T101" || typeof command.present !== "boolean") throw Error("Invalid inventory command");
    event = { seq, type: "inventory-changed", businessId: command.businessId, present: command.present };
  } else if (command.type === "tick") {
    if (!state.activeProcess || typeof command.deltaSeconds !== "number" || !Number.isFinite(command.deltaSeconds) || command.deltaSeconds < 0 || command.deltaSeconds > 3600) throw Error("Invalid tick");
    event = { seq, type: "tick", deltaSeconds: command.deltaSeconds };
  } else if (command.type === "stop") {
    if (!state.activeProcess) throw Error("No active process");
    event = { seq, type: "stopped" };
  } else throw Error("Invalid command");
  return apply(state, event);
}
function apply(state, event) {
  if (event.seq !== state.events.length + 1) throw Error("Invalid sequence");
  return freeze(event.type === "started" ? event.processId : event.type === "stopped" ? null : state.activeProcess, event.type === "pressure-changed" ? event.active : event.type === "stopped" ? false : state.pressure, event.type === "device-changed" ? { ...state.devices, [event.businessId]: event.active } : event.type === "started" && event.statePolicy === "reset" ? {} : event.type === "started" && event.statePolicy === "preset" ? { ...event.preset } : { ...state.devices }, event.type === "inventory-changed" ? { ...state.inventory, [event.businessId]: event.present } : event.type === "started" && event.statePolicy !== "preserve" ? {} : { ...state.inventory }, event.type === "tick" ? advanceSensors(state.sensors, state.activeProcess, state.devices, state.inventory, state.pressure, event.deltaSeconds) : event.type === "started" && event.statePolicy !== "preserve" ? initialSensors() : state.sensors, event.type === "started" && event.statePolicy !== "preserve" ? INITIAL_STATIC_MEASUREMENTS : keepMeasurements(state.measurements), event.type === "started" ? initialManualProcedure(event.processId) : event.type === "device-changed" && event.origin === "manual" && state.procedureState ? applyManualProcedureEvent(state.procedureState, event.businessId, event.active) : event.type === "stopped" ? null : state.procedureState, [...state.events, event]);
}
function replay(events) {
  if (!Array.isArray(events)) throw Error("Invalid event list");
  let state = initialRuntime();
  for (const raw of events) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Invalid event");
    const e = raw;
    if (e.seq !== state.events.length + 1) throw Error("Invalid sequence");
    let command;
    if (e.type === "started" && typeof e.processId === "string" && (e.statePolicy === "preserve" || e.statePolicy === "reset" || e.statePolicy === "preset") && (Object.keys(e).length === 4 || e.statePolicy === "preset" && Object.keys(e).length === 5)) command = { type: "start", processId: e.processId, statePolicy: e.statePolicy, preset: e.statePolicy === "preset" ? e.preset : void 0 };
    else if (e.type === "inventory-changed" && e.businessId === "T101" && typeof e.present === "boolean" && Object.keys(e).length === 4) command = { type: "inventory", businessId: e.businessId, present: e.present };
    else if (e.type === "pressure-changed" && typeof e.active === "boolean" && Object.keys(e).length === 3) command = { type: "pressure", active: e.active };
    else if (e.type === "tick" && typeof e.deltaSeconds === "number" && Number.isFinite(e.deltaSeconds) && Object.keys(e).length === 3) command = { type: "tick", deltaSeconds: e.deltaSeconds };
    else if (e.type === "stopped" && Object.keys(e).length === 2) command = { type: "stop" };
    else if (e.type === "device-changed" && typeof e.businessId === "string" && typeof e.active === "boolean" && (e.origin === "manual" || e.origin === "demo" || e.origin === "free-manual") && Object.keys(e).length === 5) command = { type: "device", businessId: e.businessId, active: e.active, origin: e.origin };
    else throw Error("Invalid event");
    state = dispatch(state, command);
  }
  return state;
}
const component = (tag, kind) => ({ id: `shore.${tag.toLowerCase()}`, kind, businessId: tag, ports: ["in", "out"], routes: [{ from: "in", to: "out" }] });
const link = (id, from, fromPort, to, toPort) => ({ id: `shore.pipe.${id}`, from: { node: from, port: fromPort }, to: { node: to, port: toPort }, medium: "nitrogen" });
function shoreTopology(pressureAvailable) {
  return { schemaVersion: 1, nodes: [{ id: "shore.pressure-source", kind: "source", ports: ["out"], medium: "nitrogen", driven: pressureAvailable }, component("V1004", "valve"), component("M1005", "valve"), { id: "shore.split", kind: "junction", ports: ["in", "gas", "liquid"], routes: [{ from: "in", to: "gas" }, { from: "in", to: "liquid" }] }, component("M1001", "valve"), component("Rg001", "hose"), component("V1603", "valve"), component("M1002", "valve"), component("Rg002", "hose"), component("V1604", "valve"), { id: "shore.visual-boundary.gas", kind: "sink", ports: ["in"] }, { id: "shore.visual-boundary.liquid", kind: "sink", ports: ["in"] }], edges: [link("source-v1004", "shore.pressure-source", "out", "shore.v1004", "in"), link("v1004-m1005", "shore.v1004", "out", "shore.m1005", "in"), link("m1005-split", "shore.m1005", "out", "shore.split", "in"), link("split-m1001", "shore.split", "gas", "shore.m1001", "in"), link("m1001-rg001", "shore.m1001", "out", "shore.rg001", "in"), link("rg001-v1603", "shore.rg001", "out", "shore.v1603", "in"), link("v1603-boundary", "shore.v1603", "out", "shore.visual-boundary.gas", "in"), link("split-m1002", "shore.split", "liquid", "shore.m1002", "in"), link("m1002-rg002", "shore.m1002", "out", "shore.rg002", "in"), link("rg002-v1604", "shore.rg002", "out", "shore.v1604", "in"), link("v1604-boundary", "shore.v1604", "out", "shore.visual-boundary.liquid", "in")] };
}
function resolveShore(devices, pressureAvailable, running) {
  return resolveTopology(shoreTopology(pressureAvailable && running), devices);
}
const inletTags = { bunkering: ["V1002", "M1004", "M1003", "M1002", "Rg002", "M1602", "V1602", "M1102"], "bunkering-purge": ["V1701", "C1701", "V1702", "H1710", "H1242", "H1243", "V1609", "D1604", "M1602", "V1602", "M1102"] };
const ventTags = ["M1101", "V1601", "M1601", "Rg001", "M1001", "M1006", "V1001"];
const inletEnd = (id) => `${id}.pipe.tank-in`;
const ventEnd = (id) => `${id}.pipe.gas-boundary`;
function branch(id, side, source, sink, tags, medium, driven) {
  const nodes = [{ id: source, kind: "source", ports: ["out"], medium, driven }, ...tags.map((tag) => ({ id: `${id}.${side}.${tag.toLowerCase()}`, kind: tag.startsWith("Rg") ? "hose" : "valve", businessId: tag, ports: ["in", "out"], routes: [{ from: "in", to: "out" }] })), { id: sink, kind: "sink", ports: ["in"] }];
  const edges = nodes.slice(0, -1).map((n, i) => ({ id: i === nodes.length - 2 ? side === "inlet" ? inletEnd(id) : ventEnd(id) : `${id}.pipe.${side}.${i + 1}`, from: { node: n.id, port: "out" }, to: { node: nodes[i + 1].id, port: "in" }, medium }));
  return { schemaVersion: 1, nodes, edges };
}
function inlet(id, drive) {
  return branch(id, "inlet", `${id}.${id === "bunkering" ? "methanol" : "nitrogen"}-source`, `${id}.t101-in`, inletTags[id], id === "bunkering" ? "methanol" : "nitrogen", drive);
}
function vent(id, drive) {
  return branch(id, "vent", `${id}.t101-vent-source`, `${id}.vent-visual-boundary`, ventTags, "nitrogen", drive);
}
const empty = Object.freeze({ media: Object.freeze([]), filled: false, flowing: false, conflict: false });
function unfilled(t) {
  return Object.fromEntries(t.edges.map((e) => [e.id, empty]));
}
function resolveBunkering(id, devices, inventory, sourceOn, running) {
  const feed2 = inlet(id, sourceOn);
  const rawIncoming = resolveTopology(feed2, devices);
  const incoming = sourceOn ? running ? rawIncoming : Object.fromEntries(Object.entries(rawIncoming).map(([id2, v]) => [id2, Object.freeze({ ...v, flowing: false })])) : unfilled(feed2);
  const gasAvailable = inventory.T101 === true;
  const gas = vent(id, gasAvailable && incoming[inletEnd(id)]?.filled === true);
  const rawOutgoing = gasAvailable ? resolveTopology(gas, devices) : unfilled(gas);
  const outgoing = running ? rawOutgoing : Object.fromEntries(Object.entries(rawOutgoing).map(([id2, v]) => [id2, Object.freeze({ ...v, flowing: false })]));
  return Object.freeze({ ...incoming, ...outgoing });
}
const shipInertingValves = Object.freeze(["V1701", "V1702", "V1609", "V1602", "C1701", "H1710", "H1242", "H1243", "D1604", "M1602", "M1102"]);
function shipInertingStatus(devices, pressure, running) {
  const missing = shipInertingValves.filter((id) => devices[id] !== true);
  return Object.freeze({ nitrogenPathEnabled: running && pressure && missing.length === 0, missing: Object.freeze(missing) });
}
function stageReady(stage, devices) {
  return stage.equipment.filter((id) => devices[id] !== true);
}
function evaluateProcedure(processId, activeProcess, devices, inventory, pressure) {
  const def = processes.find((p) => p.id === processId);
  if (!def) throw Error("Unknown process");
  const active = activeProcess === processId;
  let stages = def.stages.map((stage) => ({ name: stage.name, missing: stageReady(stage, devices) }));
  if (processId === "ship-inerting") {
    stages = [{ name: "氮气通路", missing: shipInertingStatus(devices, pressure, active).missing }];
  }
  if (processId === "shore-inerting") {
    resolveShore(devices, pressure, active);
    stages = [{ name: "共用上游", missing: ["V1004", "M1005"].filter((x) => devices[x] !== true) }, { name: "气相支路", missing: ["V1004", "M1005", "M1001", "Rg001", "V1603"].filter((x) => devices[x] !== true || !pressure || !active) }, { name: "液相支路", missing: ["V1004", "M1005", "M1002", "Rg002", "V1604"].filter((x) => devices[x] !== true || !pressure || !active) }];
  }
  if (processId === "bunkering" || processId === "bunkering-purge") {
    const required = inletTags[processId];
    const inletMissing = required.filter((x) => devices[x] !== true || !pressure || !active);
    const ventMissing = processId === "bunkering-purge" ? ventTags.filter((x) => devices[x] !== true || !pressure || !active || !inventory.T101) : [];
    stages = [{ name: processId === "bunkering" ? "甲醇进罐路径" : "介质入口路径", missing: inletMissing }, { name: "气相回路", missing: ventMissing }];
  }
  if (["supply-aux", "supply-main", "supply-purge", "recovery-waste", "shore-discharge", "heating", "cooling"].includes(processId)) {
    if (processId === "recovery-waste") {
      const required = ["V1501", "D1501", "H1503", "V1403", "C1701", "V1701", "V1402", "H1710", "V1605", "V1702", "V1404", "H1242", "V1502", "D1502", "P201", "P202"];
      stages = [{ name: "WPF 废液回收设备组", missing: [...required.filter((id) => devices[id] !== true), ...pressure && active ? [] : ["压力/流程未激活"]] }];
    } else {
      const branches2 = processBranches(processId, devices, pressure && active);
      stages = branches2.map((b) => ({ name: b.name, missing: b.flowing ? [] : ["路径阀门/驱动/介质源"] }));
    }
  }
  let activeStage = null;
  if (active && def.stages.some((s) => s.order === "sequence")) {
    activeStage = stages.findIndex((s) => s.missing.length > 0);
    if (activeStage < 0) activeStage = null;
  }
  return Object.freeze({ processId, active, stages: Object.freeze(stages.map((s) => Object.freeze({ name: s.name, ready: s.missing.length === 0, missing: Object.freeze(s.missing) }))), activeStage, complete: false, medium: def.medium, completion: "unconfirmed" });
}
function deriveRuntime(state, options = { stopView: "clear" }) {
  const id = state.activeProcess;
  let edges = {}, branches2 = [];
  if (id === "shore-inerting") edges = resolveShore(state.devices, state.pressure, !!id);
  else if (id === "bunkering" || id === "bunkering-purge") edges = resolveBunkering(id, state.devices, state.inventory, state.pressure, !!id);
  else if (id) {
    branches2 = processBranches(id, state.devices, state.pressure, { running: !!id, preserveFillOnStop: options.stopView === "static-accessibility" });
    edges = Object.fromEntries(branches2.flatMap((b) => Object.entries(b.segments ?? {})));
  }
  const evidence = id === "shore-inerting" ? "user-confirmed" : id === "bunkering-purge" ? "user-confirmed" : id === "bunkering" ? "handbook-text" : id === "ship-inerting" ? "wpf-gate" : id === "shore-discharge" ? "old-web-candidate" : "wpf-gate";
  return Object.freeze({ processId: id, devices: state.devices, evidence, scoreEligible: false, physicalFlow: false, stages: id ? evaluateProcedure(id, id, state.devices, state.inventory, state.pressure) : null, branches: Object.freeze(branches2), edges: Object.freeze(edges), completion: "unconfirmed", preserveFillIsNotPhysicalResidue: true });
}
const rule = (r) => Object.freeze(r);
const wpfPlaybooks = Object.freeze([
  Object.freeze({ key: "供应扫气", file: "供应扫气.json", wpfName: "供应扫气", flowId: "supply-purge", score: 100, sha256: "3ce05c4b6bfd8fa00163a0b49ad457516c7e6b3fa0842a0f45f024a066933b02", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "扫气管路连通", conditions: Object.freeze([rule({ type: "GreaterThan", names: Object.freeze(["Lit101"]), target: 1750, weight: 0.08, message: "储罐液位不足" })]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1701"]), target: null, weight: 0.09, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1702"]), target: null, weight: 0.09, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["C1701"]), target: null, weight: 0.09, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1710"]), target: null, weight: 0.09, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1242"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1243"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1422"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1421"]), target: null, weight: 0.07, message: "阀门未开启" }), rule({ type: "ValveOpen", names: Object.freeze(["H1302"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1412"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1411"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1301"]), target: null, weight: 0.07, message: null })]) }),
    Object.freeze({ name: "扫气结束", conditions: Object.freeze([]), triggers: Object.freeze([]) })
  ]) }),
  Object.freeze({ key: "加注", file: "加注.json", wpfName: "甲醇加注", flowId: "bunkering", score: 100, sha256: "a5ddafa63e218045935e50996ae02a0aa87f13de0f05567bf7f883a7da1ec4fa", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "加注管路连通", conditions: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Do101"]), target: 0.05, weight: 0.06, message: "惰化未完成" }), rule({ type: "ValveOpen", names: Object.freeze(["Rg001"]), target: null, weight: 0.04, message: "软管未连接" }), rule({ type: "ValveOpen", names: Object.freeze(["Rg002"]), target: null, weight: 0.04, message: "软管未连接" }), rule({ type: "ValveOpen", names: Object.freeze(["Rg003"]), target: null, weight: 0.04, message: "软管未连接" })]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1002"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1004"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1003"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1002"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1602"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1602"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1102"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1101"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1601"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1601"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1001"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1006"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1001"]), target: null, weight: 0.03, message: null })]) }),
    Object.freeze({ name: "加注结束", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "GreaterThan", names: Object.freeze(["Lit101"]), target: 1750, weight: 0.07, message: "加注未结束" })]) })
  ]) }),
  Object.freeze({ key: "加注扫气", file: "加注扫气.json", wpfName: "加注扫气", flowId: "bunkering-purge", score: 100, sha256: "e3cfdec8e0dd4729e2daf315403afddc613e7071da3349ed57396d0a4bdeed88", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "扫气管路连接", conditions: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Lit102"]), target: 95, weight: 0.08, message: "储罐液位不足" })]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1701"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["C1701"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1702"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1710"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1242"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1102"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1243"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1609"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1604"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1602"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1602"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1102"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1101"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1601"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1601"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1001"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1006"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1001"]), target: null, weight: 0.03, message: null })]) }),
    Object.freeze({ name: "扫气结束", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Lit101"]), target: 95, weight: 0.08, message: "储罐液位不足" })]) })
  ]) }),
  Object.freeze({ key: "惰化", file: "惰化.json", wpfName: "岸载惰化", flowId: "shore-inerting", score: 100, sha256: "a449a7903a8113fc07336a9b40a0d1650f509cf7a73372f99fd5549133c001e0", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "岸载惰化管路连通", conditions: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["Rg001"]), target: null, weight: 0.1, message: "软管未连接" }), rule({ type: "ValveOpen", names: Object.freeze(["Rg002"]), target: null, weight: 0.1, message: "软管未连接" }), rule({ type: "ValveOpen", names: Object.freeze(["Rg003"]), target: null, weight: 0.1, message: "软管未连接" })]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1004"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1005"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1001"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1002"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1603"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1604"]), target: null, weight: 0.1, message: null })]) }),
    Object.freeze({ name: "惰化结束", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Do202"]), target: 0.03, weight: 0.1, message: "岸载惰化未完成" })]) })
  ]) }),
  Object.freeze({ key: "水乙二醇系统_加热", file: "水乙二醇系统_加热.json", wpfName: "水乙二醇系统_加热", flowId: "heating", score: 100, sha256: "5c4f309ca899025106f0377678cfb9fb4ffc12a2870ccea611f9186796e8c87b", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "完成甲醇加热操作", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["H1403"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["P402"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1404"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1405"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1406"]), target: null, weight: 0.05, message: null }), rule({ type: "EqualsTo", names: Object.freeze(["C1401"]), target: 0.25, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1401"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1402"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1403"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["P401"]), target: null, weight: 0.1, message: null })]) }),
    Object.freeze({ name: "温度调节到指定值", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Tit42"]), target: 40, weight: 0.1, message: null }), rule({ type: "GreaterThan", names: Object.freeze(["Tit42"]), target: 20, weight: 0.1, message: null }), rule({ type: "EqualsTo", names: Object.freeze(["C1401"]), target: 0.25, weight: 0, message: null })]) })
  ]) }),
  Object.freeze({ key: "水乙二醇系统_降温", file: "水乙二醇系统_降温.json", wpfName: "水乙二醇系统_降温", flowId: "cooling", score: 100, sha256: "649930fcefc8a3a46916997593a8c2709286dd15f1ff998e108d5e23653cf13a", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "完成甲醇加热操作", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["H1403"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1403"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1404"]), target: null, weight: 0.1, message: null }), rule({ type: "EqualsTo", names: Object.freeze(["C1401"]), target: 0.25, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1401"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1402"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1403"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["P401"]), target: null, weight: 0.1, message: null })]) }),
    Object.freeze({ name: "温度调节到指定值", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Tit42"]), target: 40, weight: 0.1, message: null }), rule({ type: "GreaterThan", names: Object.freeze(["Tit42"]), target: 20, weight: 0.1, message: null }), rule({ type: "EqualsTo", names: Object.freeze(["C1401"]), target: 0.25, weight: 0, message: null })]) })
  ]) }),
  Object.freeze({ key: "甲醇供应", file: "甲醇供应.json", wpfName: "供应甲醇", flowId: "supply-main", score: 100, sha256: "a227f10cad6ef86cac1c96c9b03745509592c3df6fb6f0bd3a94b1744f1f9f28", weightSum: 1.02, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "T101容量", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "GreaterThan", names: Object.freeze(["Lit101"]), target: 1750, weight: 0.1, message: "T101 储罐内没有足够甲醇" })]) }),
    Object.freeze({ name: "供应管路连通", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1102"]), target: null, weight: 0.06, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1201"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1202"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1202"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1203"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1206"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1207"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1231"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1232"]), target: null, weight: 0.03, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1301"]), target: null, weight: 0.04, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1302"]), target: null, weight: 0.04, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["P102"]), target: null, weight: 0.12, message: "P102 泵未打开" }), rule({ type: "ValveOpen", names: Object.freeze(["Engine01"]), target: null, weight: 0.15, message: "01 发动机处于运转状态" }), rule({ type: "ValveOpen", names: Object.freeze(["Engine02"]), target: null, weight: 0.15, message: "02 发动机处于运转状态" })]) }),
    Object.freeze({ name: "供应结束", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Lit101"]), target: 600, weight: 0.07, message: "供应未完成，液位应处于600mm以下" })]) })
  ]) }),
  Object.freeze({ key: "甲醇泄露", file: "甲醇泄露.json", wpfName: "甲醇泄露", flowId: null, score: 100, sha256: "b591def9081678209fc84abb75b44054a76ced1242b67a00544719167e1b0f0f", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "完成甲醇泄露操作", conditions: Object.freeze([rule({ type: "GreaterThan", names: Object.freeze(["DI41", "DI41A"]), target: 0.4, weight: 0.1, message: "同时达到40%自动切断阀门" })]), triggers: Object.freeze([rule({ type: "DeviceClose", names: Object.freeze(["P101"]), target: null, weight: 0.1, message: "泵P101未关闭" }), rule({ type: "ValveClose", names: Object.freeze(["V1102"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveClose", names: Object.freeze(["M1201"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1202"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["D1202"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1201"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["D1201"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1203"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1206"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1207"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1205"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1231"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["V1232"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["M1302"]), target: null, weight: 0.05, message: null }), rule({ type: "ValveClose", names: Object.freeze(["M1301"]), target: null, weight: 0.05, message: null })]) })
  ]) }),
  Object.freeze({ key: "甲醇流量泵失效", file: "甲醇流量泵失效.json", wpfName: "甲醇流量泵失效", flowId: null, score: 100, sha256: "0dcd9ce9766cc649851ad201f09009abf837b212cc47933071ad414950c5f5ed", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "关闭P102泵管路", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "ValveClose", names: Object.freeze(["P102"]), target: null, weight: 0.3, message: "未关闭故障泵" }), rule({ type: "ValveClose", names: Object.freeze(["V1202"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveClose", names: Object.freeze(["D1202"]), target: null, weight: 0.1, message: null })]) }),
    Object.freeze({ name: "切换为泵P101", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["P101"]), target: null, weight: 0.3, message: "未打开备用泵" }), rule({ type: "ValveOpen", names: Object.freeze(["V1201"]), target: null, weight: 0.1, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1201"]), target: null, weight: 0.1, message: null })]) })
  ]) }),
  Object.freeze({ key: "船载惰化", file: "船载惰化.json", wpfName: "船载惰化", flowId: "ship-inerting", score: 100, sha256: "34c491e79b110d159586ec702ccbf7774d85bd0a6c7490f5362d9965bf65c0e3", weightSum: 1, missingWeightCount: 0, steps: Object.freeze([
    Object.freeze({ name: "岸载惰化管路连通", conditions: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Do101"]), target: null, weight: 0.1, message: "岸载惰化未完成" })]), triggers: Object.freeze([rule({ type: "ValveOpen", names: Object.freeze(["V1701"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1702"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["C1701"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1710"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1242"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["H1243"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1609"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["D1604"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1602"]), target: null, weight: 0.08, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["V1602"]), target: null, weight: 0.07, message: null }), rule({ type: "ValveOpen", names: Object.freeze(["M1102"]), target: null, weight: 0.08, message: null })]) }),
    Object.freeze({ name: "惰化结束", conditions: Object.freeze([]), triggers: Object.freeze([rule({ type: "LessThan", names: Object.freeze(["Do101"]), target: 0.05, weight: 0.11, message: "惰化未完成" })]) })
  ]) })
]);
const wpfProblems = Object.freeze({
  "供应扫气": Object.freeze([]),
  "加注": Object.freeze([]),
  "加注扫气": Object.freeze(["step0:duplicate rule ValveOpen M1102"]),
  "惰化": Object.freeze([]),
  "水乙二醇系统_加热": Object.freeze([]),
  "水乙二醇系统_降温": Object.freeze(["step0:duplicate rule ValveOpen H1403"]),
  "甲醇供应": Object.freeze([]),
  "甲醇泄露": Object.freeze([]),
  "甲醇流量泵失效": Object.freeze([]),
  "船载惰化": Object.freeze(["step0:LessThan Do101 missing target value"])
});
const sceneEquipment = [
  "A1201",
  "A1701",
  "B11",
  "B12",
  "C01",
  "C1201",
  "C1401",
  "C1701",
  "C1702",
  "D1101",
  "D1201",
  "D1202",
  "D1203",
  "D1207",
  "D1208",
  "D1411",
  "D1412",
  "D1421",
  "D1422",
  "D1501",
  "D1502",
  "D1603",
  "D1604",
  "Engine01",
  "Engine02",
  "FanForPit1ABackup",
  "FanForPit2ABackup",
  "FanForPit7ABackup",
  "FanFor燃料准备间",
  "FanFor燃料隔离空仓通风系统",
  "FuelStation",
  "H1201",
  "H1230",
  "H1231",
  "H1241",
  "H1242",
  "H1243",
  "H1301",
  "H1302",
  "H1401",
  "H1402",
  "H1403",
  "H1404",
  "H1405",
  "H1406",
  "H1411",
  "H1412",
  "H1421",
  "H1422",
  "H1423",
  "H1432",
  "H1442",
  "H1501",
  "H1502",
  "H1503",
  "H1710",
  "H1711",
  "H1712",
  "HE101",
  "HE401",
  "M1001",
  "M1002",
  "M1003",
  "M1004",
  "M1005",
  "M1006",
  "M1101",
  "M1102",
  "M1201",
  "M1301",
  "M1302",
  "M1601",
  "M1602",
  "NC1101",
  "P1001",
  "P101",
  "P102",
  "P201",
  "P202",
  "P401",
  "P402",
  "Rg001",
  "Rg002",
  "Rg003",
  "V1001",
  "V1002",
  "V1004",
  "V1101",
  "V1102",
  "V1201",
  "V1202",
  "V1203",
  "V1205",
  "V1206",
  "V1207",
  "V1210",
  "V1214",
  "V1231",
  "V1232",
  "V1301",
  "V1302",
  "V1303",
  "V1304",
  "V1401",
  "V1402",
  "V1403",
  "V1404",
  "V1501",
  "V1502",
  "V1503",
  "V1601",
  "V1602",
  "V1603",
  "V1604",
  "V1605",
  "V1606",
  "V1608",
  "V1609",
  "V1701",
  "V1702",
  "V1703"
];
const V1101 = "燃料舱氮气吹扫阀";
const D1101 = "燃料舱氮气吹扫止回阀";
const V1102 = "燃料舱出口阀";
const V1201 = "1号升压泵入口阀";
const V1202 = "2号升压泵入口阀";
const V1203 = "换热器甲醇出口阀";
const V1206 = "过滤器甲醇出口阀";
const V1207 = "甲醇流量计出口阀";
const V1210 = "初滤器排放阀";
const V1211 = "1号升压泵排放阀";
const V1212 = "2号升压泵排放阀";
const V1213 = "双联滤器排放阀";
const V1214 = "甲醇换热器排放阀";
const V1231 = "1号主机甲醇供应阀";
const V1232 = "2号主机甲醇供应阀";
const D1201 = "1号升压泵出口止回阀";
const D1202 = "2号升压泵出口止回阀";
const D1203 = "燃料舱出口氮气吹扫止回阀";
const D1207 = "回收管路氮气吹扫止回阀";
const D1208 = "缓冲装置出口止回阀";
const V1303 = "1号双壁管排放阀";
const V1304 = "2号双壁管排放阀";
const D1411 = "1号主机供气阀组氮气吹扫止回阀";
const D1421 = "2号主机供气阀组氮气吹扫止回阀";
const D1412 = "1号主机双壁管氮气吹扫止回阀";
const D1422 = "2号主机双壁管氮气吹扫止回阀";
const V1501 = "1号回收泵入口阀";
const V1502 = "2号回收泵入口阀";
const V1503 = "回收舱氮封阀";
const D1501 = "1号回收泵出口止回阀";
const D1502 = "2号回收泵出口止回阀";
const V1601 = "气相甲醇加注阀";
const V1602 = "液相甲醇加注阀";
const V1603 = "气相管路入口气体排放阀";
const V1604 = "液相管路入口气体排放阀";
const V1605 = "加注站集液盘排放阀";
const V1606 = "加注站集液盘放空阀";
const V1608 = "回收罐废液排岸阀";
const V1609 = "加注站氮气管路阀";
const D1603 = "气相管路入口氮气吹扫止回阀";
const D1604 = "液相管路入口氮气吹扫止回阀";
const V1401 = "加热器入口阀";
const V1402 = "加热器出口阀";
const V1403 = "水泵出口阀";
const V1404 = "膨胀柜水箱入口阀";
const V1701 = "氮气撬入口截止阀";
const V1702 = "氮气撬出口截止阀";
const V1703 = "氮气撬旁路截止阀";
const C1701 = "氮气撬装置减压阀";
const C1702 = "氮气撬氧含量检测管路减压阀";
const M1101 = "燃料舱气相甲醇加注入口控制阀";
const M1102 = "燃料舱液相甲醇加注入口控制阀";
const H1423 = "燃料舱集液盘排放阀";
const M1201 = "燃料舱甲醇出口紧急切断阀";
const H1201 = "燃料罐出口氮气吹扫阀";
const H1241 = "氮气透气控制阀";
const H1242 = "1号双截止控制阀";
const H1243 = "2号双截止控制阀";
const H1230 = "供气撬集液盘排放阀";
const H1231 = "燃料准备间污水井排放阀";
const M1301 = "1号主机甲醇供应紧急切断阀";
const M1302 = "2号主机甲醇供应紧急切断阀";
const H1412 = "1号FVT氮气吹扫控制阀";
const H1422 = "2号FVT氮气吹扫控制阀";
const H1432 = "1号主机双壁管氮气吹扫控制阀";
const H1442 = "2号主机双壁管氮气吹扫控制阀";
const H1301 = "1号主机回流控制阀";
const H1302 = "2号主机回流控制阀";
const H1411 = "1号FVT氮气吹扫回流控制阀";
const H1421 = "2号FVT氮气吹扫回流控制阀";
const H1501 = "隔膜泵入口控制阀";
const H1502 = "回收罐排岸控制阀";
const H1503 = "回收集舱控制阀";
const M1601 = "甲醇气相加注入口紧急切断阀";
const M1602 = "甲醇液相加注入口紧急切断阀";
const H1710 = "氮气管总控制阀";
const H1711 = "氮气管排气控制阀";
const H1401 = "江水入口控制阀";
const H1402 = "江水出口控制阀";
const H1403 = "1号淡水入口控制阀";
const H1404 = "2号淡水入口控制阀";
const H1405 = "1号淡水出口控制阀";
const H1406 = "2号淡水出口控制阀";
const C1201 = "甲醇回液调节阀";
const C01 = "调节阀";
const C1401 = "换热器出口三通调节阀";
const A1201 = "升压泵出口安全阀";
const A1701 = "氮气出口安全阀";
const B11 = "燃料仓泄压呼吸阀";
const V1302 = "主机1双壁管出口高压型针阀";
const V1301 = "主机2双壁管出口高压型针阀";
const V1002 = "加注端燃料入口阀";
const M1004 = "加注端燃料入口紧急切断阀";
const M1003 = "加注端燃料入口紧急切断阀";
const V1004 = "氮气加注止回阀";
const M1005 = "氮气加注紧急切断阀";
const M1001 = "气相回收拉断保护阀";
const M1006 = "气相甲醇集中处置紧急切断阀";
const V1001 = "气相甲醇回收主路手动阀";
const H1712 = "氮气管排气控制阀";
const V1205 = "甲醇流量计旁通阀";
const M1002 = "液相加注拉断保护阀";
const NC1101 = "氮封减压阀";
const Rg001 = "甲醇燃料仓返回气口软管";
const Rg002 = "甲醇加注进口软管";
const Rg003 = "废液排岸软管";
const RG001 = "甲醇燃料仓返回气口软管";
const RG002 = "甲醇加注进口软管";
const RG003 = "废液排岸软管";
const legacy = {
  V1101,
  D1101,
  V1102,
  V1201,
  V1202,
  V1203,
  V1206,
  V1207,
  V1210,
  V1211,
  V1212,
  V1213,
  V1214,
  V1231,
  V1232,
  D1201,
  D1202,
  D1203,
  D1207,
  D1208,
  V1303,
  V1304,
  D1411,
  D1421,
  D1412,
  D1422,
  V1501,
  V1502,
  V1503,
  D1501,
  D1502,
  V1601,
  V1602,
  V1603,
  V1604,
  V1605,
  V1606,
  V1608,
  V1609,
  D1603,
  D1604,
  V1401,
  V1402,
  V1403,
  V1404,
  V1701,
  V1702,
  V1703,
  C1701,
  C1702,
  M1101,
  M1102,
  H1423,
  M1201,
  H1201,
  H1241,
  H1242,
  H1243,
  H1230,
  H1231,
  M1301,
  M1302,
  H1412,
  H1422,
  H1432,
  H1442,
  H1301,
  H1302,
  H1411,
  H1421,
  H1501,
  H1502,
  H1503,
  M1601,
  M1602,
  H1710,
  H1711,
  H1401,
  H1402,
  H1403,
  H1404,
  H1405,
  H1406,
  C1201,
  C01,
  C1401,
  A1201,
  A1701,
  B11,
  V1302,
  V1301,
  V1002,
  M1004,
  M1003,
  V1004,
  M1005,
  M1001,
  M1006,
  V1001,
  H1712,
  V1205,
  M1002,
  NC1101,
  Rg001,
  Rg002,
  Rg003,
  RG001,
  RG002,
  RG003
};
const names = legacy;
const equipment = Object.freeze([.../* @__PURE__ */ new Set([...processes.flatMap((p) => p.stages.flatMap((s) => s.equipment)), ...processes.flatMap((p) => branchEquipment(p.id)), ...processes.flatMap((p) => sceneEquipmentIds(p.id)), ...sceneEquipment, "Rg001", "Rg002", "Rg003", "T101", "Engine01", "Engine02"])].sort().map((businessId) => Object.freeze({ id: `device.tag.${businessId.toLowerCase()}`, businessId, legacyName: names[businessId] ?? null, kind: businessId === "T101" || businessId === "FuelStation" || businessId === "ShoreTank" || /^Pm|^Do/.test(businessId) ? "unknown" : /^P\d+$/.test(businessId) ? "pump" : /^Rg\d+$/.test(businessId) ? "hose" : /^[VMDHCR]\d+$/.test(businessId) ? "valve" : "unknown", identityStatus: "provisional" })));
const assessmentDeviceCategories = Object.freeze({
  ...Object.fromEntries(equipment.map((e) => [e.businessId, "device"])),
  Lit101: "sensor",
  Lit102: "sensor",
  Tit42: "sensor",
  Do101: "sensor",
  Do201: "sensor",
  Do202: "sensor",
  Do203: "sensor",
  C1401: "wpf-only",
  V1205: "wpf-only",
  DI41: "wpf-only",
  DI41A: "wpf-only"
});
const wpfUnresolved = Object.freeze({
  "岸载惰化": ["Rg003 已按用户决定纳入评分；Do202 旧阈值 0.03 仅作历史证据", "WPF 动画门控不含端口方向，不能当作真实管路依据"],
  "船载惰化": ["首阶段条件 LessThan Do101 未给比较值，WPF 原数据即无效；新评分改用 Do201", "旧判据 Do101 < 0.05 仅作历史证据"],
  "甲醇加注": ["WPF 条件含 Rg003，用户仅确认 Rg001/Rg002；本规则未绑定 Rg003", "WPF 结束判据 Lit101 > 1750 仅作历史证据，已从有效规则中移除"],
  "加注扫气": ["同一阶段内 M1102 出现两次（0.08 与 0.03），WPF 原数据如此", "Lit102/Lit101 < 95 与 D1604 相关阈值待用户确认；PPT “三小时”未映射"],
  "供应甲醇": ["显式权重合计 1.02，已按用户决定归一化至 100 分；原始权重保留在 declaredWeight", "P102/Engine01/Engine02 以 ValveOpen 语义计分，依赖旧录制器的 0/1 状态"],
  "供应扫气": ["WPF 使用 H1710/H1243，手册正文列 H1701；用户已选定 H1710/H1243", "WPF 条件 Lit101 > 1750 属旧量程遗留，已禁用（仅历史证据）"],
  "水乙二醇系统_加热": ["C1401 = 0.25 与 Tit42 区间来自旧评分定义，非现场温控设定"],
  "水乙二醇系统_降温": ["同一阶段内 H1403 出现两次（均为 0.1）", "步名仍为“完成甲醇加热操作”，与降温语义不符，保留原样"],
  "甲醇泄露": ["故障处置演练，新核心尚无对应流程 ID"],
  "甲醇流量泵失效": ["故障处置演练，新核心尚无对应流程 ID"]
});
const FLOW_WITHOUT_WPF_PLAYBOOK = Object.freeze(["supply-aux", "recovery-waste", "shore-discharge"]);
const collectRules = (step) => [...step.conditions, ...step.triggers];
const defaultWeight = (steps) => {
  const rules = steps.flatMap(collectRules);
  const missing = rules.filter((r) => r.weight === null).length;
  const explicit = rules.reduce((sum, r) => sum + (r.weight ?? 0), 0);
  return rules.length > 0 && missing > 0 ? (1 - explicit) / missing : 1;
};
const toRules = (stageIndex, role, rules, fallback, scale, evidence) => rules.map((r, index) => Object.freeze({
  id: `${stageIndex}:${role}:${index}`,
  type: r.type,
  names: Object.freeze([...r.names]),
  target: r.target,
  weight: (r.weight ?? fallback) * scale,
  declaredWeight: r.weight,
  message: r.message,
  evidence
}));
const replaceSensorRule = (rule2, replacement) => Object.freeze({
  ...rule2,
  type: replacement.type,
  names: Object.freeze([...replacement.names]),
  target: replacement.target,
  message: replacement.message,
  evidence: "user-confirmed",
  derivedFrom: `${rule2.type} ${rule2.names.join(" ")} ${rule2.target ?? "null"}；${replacement.note}`
});
const buildFromWpf = () => wpfPlaybooks.filter((p) => p.flowId).map((p) => {
  const fallback = defaultWeight(p.steps);
  const scale = Math.abs(p.weightSum - 1) > 1e-9 ? 1 / p.weightSum : 1;
  const stages = p.steps.map((s, i) => Object.freeze({
    name: s.name,
    conditions: Object.freeze(toRules(i, "condition", s.conditions, fallback, scale, "wpf-playbook")),
    triggers: Object.freeze(toRules(i, "trigger", s.triggers, fallback, scale, "wpf-playbook"))
  }));
  return { p, stages, fallback, scale };
}).map(({ p, stages, fallback, scale }) => {
  const historical = [];
  let finalStages = stages;
  if (p.flowId === "ship-inerting") {
    historical.push("WPF 结束判据 LessThan Do101 < 0.05（仅历史证据）");
    finalStages = stages.map((stage, index) => index === 0 ? stage : Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.map((rule2) => rule2.names[0] === "Do101" ? replaceSensorRule(rule2, { names: ["Do201"], type: "LessThan", target: 3, message: "惰化未完成（Do201 应≤ 3 %V/V）", note: "产品决定：船载用 Do201 ≤ 3" }) : rule2))
    }));
  }
  if (p.flowId === "shore-inerting") {
    historical.push("WPF 结束判据 LessThan Do202 < 0.03（仅历史证据）");
    finalStages = stages.map((stage, index) => index === 0 ? stage : Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.map((rule2) => rule2.names[0] === "Do202" ? replaceSensorRule(rule2, { names: ["Do202"], type: "LessThan", target: 3, message: "惰化未完成（Do202 应≤ 3 %V/V）", note: "产品决定：岸载用 Do202 ≤ 3" }) : rule2))
    }));
    finalStages = finalStages.map((stage, index) => index !== 0 ? stage : Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.map((rule2) => rule2.names[0] === "Rg003" ? Object.freeze({ ...rule2, evidence: "user-confirmed" }) : rule2))
    }));
  }
  if (p.flowId === "supply-purge") {
    historical.push("WPF 供应扫气条件 GreaterThan Lit101 > 1750 属旧量程遗留，已禁用（仅历史证据）");
    const kept = finalStages.map((stage) => Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.filter((rule2) => !(rule2.names.join() === "Lit101" && rule2.type === "GreaterThan" && rule2.target === 1750)))
    }));
    const total = kept.flatMap((st) => [...st.conditions, ...st.triggers]).reduce((sum, rule2) => sum + rule2.weight, 0);
    finalStages = total > 0 && Math.abs(total - 1) > 1e-12 ? kept.map((stage) => Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.map((rule2) => Object.freeze({ ...rule2, weight: rule2.weight / total }))),
      triggers: Object.freeze(stage.triggers.map((rule2) => Object.freeze({ ...rule2, weight: rule2.weight / total })))
    })) : kept;
  }
  if (p.flowId === "bunkering") {
    historical.push("WPF 加注结束 GreaterThan Lit101 > 1750 仅历史证据，不再作为停止/完成条件");
    const kept = finalStages.map((stage) => Object.freeze({
      ...stage,
      triggers: Object.freeze(stage.triggers.filter((rule2) => !(rule2.names.join() === "Lit101" && rule2.type === "GreaterThan" && rule2.target === 1750)))
    }));
    const total = kept.flatMap((st) => [...st.conditions, ...st.triggers]).reduce((sum, rule2) => sum + rule2.weight, 0);
    finalStages = total > 0 && Math.abs(total - 1) > 1e-12 ? kept.map((stage) => Object.freeze({
      ...stage,
      conditions: Object.freeze(stage.conditions.map((rule2) => Object.freeze({ ...rule2, weight: rule2.weight / total }))),
      triggers: Object.freeze(stage.triggers.map((rule2) => Object.freeze({ ...rule2, weight: rule2.weight / total })))
    })) : kept;
  }
  return Object.freeze({
    id: `wpf:${p.key}`,
    flowId: p.flowId,
    wpfName: p.wpfName,
    file: p.file,
    sourceVersion: "wpf-playbooks@2026-11-24",
    sha256: p.sha256,
    maxScore: p.score,
    defaultRuleWeight: fallback,
    stages: Object.freeze(finalStages),
    weightSum: 1,
    unresolved: Object.freeze([...wpfUnresolved[p.wpfName] ?? []]),
    historical: Object.freeze(historical),
    provisional: false,
    weightNormalized: scale !== 1
  });
});
const buildProvisional = (flowId) => {
  const definition = processes.find((p) => p.id === flowId);
  if (!definition) throw new Error(`Unknown flow: ${flowId}`);
  const closeDevices = flowId === "supply-aux" ? ["M1301", "M1302"] : [];
  const devices = [.../* @__PURE__ */ new Set([...definition.stages.flatMap((s) => s.equipment), ...branchEquipment(flowId)])].filter((id) => !closeDevices.includes(id));
  const rules = [
    ...devices.map((name, index) => Object.freeze({
      id: `0:trigger:${index}`,
      type: /^P\d+$/i.test(name) ? "DeviceOpen" : "ValveOpen",
      names: Object.freeze([name]),
      target: null,
      weight: 1 / (devices.length + closeDevices.length),
      declaredWeight: null,
      message: null,
      evidence: "provisional"
    })),
    ...closeDevices.map((name, index) => Object.freeze({
      id: `0:trigger:${devices.length + index}`,
      type: "ValveClose",
      names: Object.freeze([name]),
      target: null,
      weight: 1 / (devices.length + closeDevices.length),
      declaredWeight: null,
      message: null,
      evidence: "provisional"
    }))
  ];
  return Object.freeze({
    id: `provisional:${flowId}`,
    flowId,
    wpfName: `${definition.name}（临时）`,
    file: "（无 WPF Playbook）",
    sourceVersion: "provisional@2026-11-24",
    sha256: "",
    maxScore: 100,
    defaultRuleWeight: 1 / rules.length,
    stages: Object.freeze([Object.freeze({ name: "流程门控（临时）", conditions: Object.freeze([]), triggers: Object.freeze(rules) })]),
    weightSum: 1,
    unresolved: Object.freeze([
      "无 WPF 评分依据；当前按流程门控设备生成 provisional 规则",
      "门控全部成立即得满分，不代表工艺完成；待正式规则替换"
    ]),
    historical: Object.freeze([]),
    provisional: true,
    weightNormalized: false
  });
};
function buildAssessmentDefinitions() {
  return Object.freeze([...buildFromWpf(), ...FLOW_WITHOUT_WPF_PLAYBOOK.map(buildProvisional)]);
}
const assessmentDefinitions = buildAssessmentDefinitions();
const assessmentByFlow = (flowId) => assessmentDefinitions.find((d) => d.flowId === flowId) ?? null;
const KNOWN_TYPES = /* @__PURE__ */ new Set(["GreaterThan", "LessThan", "EqualsTo", "ValveOpen", "ValveClose", "DeviceOpen", "DeviceClose", "LessThanOrEqual"]);
function validateAssessmentDefinition(def) {
  const issues = [];
  const add = (code, path, detail2) => issues.push({ code, definitionId: def.id, path, detail: detail2 });
  if (!def.stages.length) add("empty-playbook", "stages", "流程没有任何阶段");
  if (new Set(def.stages.map((s) => s.name)).size !== def.stages.length) add("duplicate-stage-name", "stages", "存在重名阶段");
  const ids = /* @__PURE__ */ new Set();
  def.stages.forEach((stage, si) => {
    if (!stage.conditions.length && !stage.triggers.length && si !== def.stages.length - 1) add("empty-step", `stages[${si}]`, "阶段没有条件也没有触发器");
    for (const role of ["conditions", "triggers"]) for (const rule2 of stage[role]) {
      const path = `stages[${si}].${role}[${rule2.id}]`;
      if (ids.has(rule2.id)) add("duplicate-rule-id", path, rule2.id);
      ids.add(rule2.id);
      if (!KNOWN_TYPES.has(rule2.type)) add("unknown-type", path, String(rule2.type));
      if (!rule2.names.length) add("empty-rule-names", path, "规则没有设备位号");
      for (const name of rule2.names) if (!assessmentDeviceCategories[name]) add("unknown-device", path, name);
      if ((rule2.type === "GreaterThan" || rule2.type === "LessThan" || rule2.type === "EqualsTo" || rule2.type === "LessThanOrEqual") && rule2.target === null) add("missing-target", path, `${rule2.type} 缺少比较值`);
      if (rule2.declaredWeight === null && rule2.evidence === "wpf-playbook") add("missing-weight", path, "未声明权重，按 WPF 默认公式补足");
      if (!Number.isFinite(rule2.weight) || rule2.weight < 0) add("invalid-weight", path, String(rule2.declaredWeight));
    }
  });
  const seen = /* @__PURE__ */ new Set();
  def.stages.forEach((stage, si) => {
    for (const role of ["conditions", "triggers"]) for (const rule2 of stage[role]) {
      const key2 = `${si}|${role}|${rule2.type}|${rule2.names.join(" ")}`;
      if (seen.has(key2)) add("duplicate-rule", `stages[${si}].${role}`, `${rule2.type} ${rule2.names.join(" ")}`);
      seen.add(key2);
    }
  });
  if (Math.abs(def.weightSum - 1) > 1e-9) add("weight-sum-not-one", "weightSum", String(def.weightSum));
  for (const note of wpfProblems[def.file.replace(/\.json$/, "")] ?? []) add("wpf-source-problem", "source", note);
  return issues;
}
const EPS = Number.EPSILON;
const OPEN_THRESHOLD = 0.01;
function evaluateRule(rule2, states) {
  for (const name of rule2.names) {
    const value = states[name];
    if (typeof value !== "number" || !Number.isFinite(value)) return false;
    const passed = rule2.type === "EqualsTo" ? rule2.target !== null && Math.abs(rule2.target - value) < EPS : rule2.type === "LessThan" ? rule2.target !== null && rule2.target - value > EPS : rule2.type === "GreaterThan" ? rule2.target !== null && value - rule2.target > EPS : rule2.type === "LessThanOrEqual" ? rule2.target !== null && value - rule2.target <= EPS : rule2.type === "ValveOpen" || rule2.type === "DeviceOpen" ? value > OPEN_THRESHOLD : rule2.type === "ValveClose" || rule2.type === "DeviceClose" ? value < OPEN_THRESHOLD : false;
    if (!passed) return false;
  }
  return true;
}
function createRun(def, options = {}) {
  const acceptedOrigins = Object.freeze([...options.acceptOrigins ?? ["manual"]]);
  return Object.freeze({
    definitionId: def.id,
    stageIndex: -1,
    score: 0,
    maxScore: def.maxScore,
    details: Object.freeze([]),
    states: Object.freeze({}),
    ignoredFrames: 0,
    finished: def.stages.length === 0,
    acceptedOrigins
  });
}
const detail = (stage, stageIndex, rule2, role, passed, maxScore, recordedAtCollection) => Object.freeze({
  stageIndex,
  stageName: stage.name,
  role,
  ruleId: rule2.id,
  names: rule2.names,
  type: rule2.type,
  target: rule2.target,
  passed,
  scoreChange: passed ? rule2.weight * maxScore : 0,
  maxScore: rule2.weight * maxScore,
  message: passed ? "OK" : rule2.message ?? `${rule2.type} ${rule2.names.join(" ")} 未满足`,
  recordedAtCollection
});
function settleStage(def, stageIndex, states) {
  const stage = def.stages[stageIndex];
  const out = [];
  for (const rule2 of stage.conditions) out.push(detail(stage, stageIndex, rule2, "condition", evaluateRule(rule2, states), def.maxScore, false));
  for (const rule2 of stage.triggers) out.push(detail(stage, stageIndex, rule2, "trigger", true, def.maxScore, false));
  return out;
}
function feed(def, run, frame) {
  if (!run.acceptedOrigins.includes(frame.origin)) return Object.freeze({ ...run, ignoredFrames: run.ignoredFrames + 1 });
  const merged = { ...run.states };
  for (const [name, value] of Object.entries(frame.changes)) if (typeof value === "number" && Number.isFinite(value)) merged[name] = value;
  const states = Object.freeze({ ...merged });
  const next = run.stageIndex + 1;
  if (next >= def.stages.length) return Object.freeze({ ...run, states, finished: true });
  const stage = def.stages[next];
  if (!stage.triggers.every((rule2) => evaluateRule(rule2, states))) return Object.freeze({ ...run, states });
  const details = Object.freeze([...run.details, ...settleStage(def, next, states)]);
  return Object.freeze({
    ...run,
    stageIndex: next,
    states,
    details,
    score: details.reduce((sum, item) => sum + item.scoreChange, 0),
    finished: next === def.stages.length - 1
  });
}
function collect(def, run) {
  const details = [...run.details];
  for (let index = run.stageIndex + 1; index < def.stages.length; index++) {
    const stage = def.stages[index];
    for (const rule2 of stage.conditions) details.push(detail(stage, index, rule2, "condition", false, def.maxScore, true));
    for (const rule2 of stage.triggers) details.push(detail(stage, index, rule2, "trigger", false, def.maxScore, true));
  }
  return Object.freeze({
    definitionId: def.id,
    score: run.score,
    maxScore: def.maxScore,
    details: Object.freeze(details),
    reachedStages: run.stageIndex + 1,
    stageCount: def.stages.length,
    finished: run.finished
  });
}
const LIT101_RANGE_MM = 2900;
const LIT101_HIGH_ALARM_MM = 2755;
const LIT101_HIGH_HIGH_ALARM_MM = 2842;
const ALARM_PENALTY_PROVISIONAL = true;
const ALARM_TRIGGERS_AUTOMATIC_INTERLOCK = false;
const ALARM_AFFECTS_COMPLETION = false;
const ALARM_PENALTY = Object.freeze({ high: 10, highHigh: 20 });
function lit101AlarmLevel(value) {
  if (!Number.isFinite(value) || value < 0) return "none";
  if (value - LIT101_HIGH_HIGH_ALARM_MM >= -Number.EPSILON) return "highHigh";
  if (value - LIT101_HIGH_ALARM_MM >= -Number.EPSILON) return "high";
  return "none";
}
const rank = (level) => level === "highHigh" ? 2 : level === "high" ? 1 : 0;
function alarmHandlingConfig(flowId) {
  const definition = processes.find((p) => p.id === flowId);
  const sources = {};
  const add = (id, source) => {
    if (!/^[MHC]\d+/i.test(id)) return;
    (sources[id] ??= /* @__PURE__ */ new Set()).add(source);
  };
  for (const stage of definition?.stages ?? []) for (const id of stage.equipment) add(id, `stage:${stage.name}`);
  for (const id of branchEquipment(flowId)) add(id, "branch");
  const handlingValves = Object.keys(sources).sort();
  const valveSources = {};
  for (const [id, set] of Object.entries(sources)) valveSources[id] = Object.freeze([...set].sort());
  const others = processes.map((p) => p.id).filter((id) => id !== flowId);
  const sharedWithOtherFlows = {};
  for (const valve of handlingValves) {
    const owners = others.filter((other) => alarmHandlingValvesRaw(other).includes(valve));
    if (owners.length) sharedWithOtherFlows[valve] = Object.freeze(owners.sort());
  }
  const notes = [];
  if (flowId === "recovery-waste") {
    notes.push("D1501 按“D 开头不是气阀”排除；若 H1502 属于 P202 流程则保留，本清单仅标来自流程设备组，不将其归为排岸支路");
  }
  for (const [valve, owners] of Object.entries(sharedWithOtherFlows)) notes.push(`${valve} 也出现在：${owners.join("、")}（同名不代表同一条支路）`);
  return Object.freeze({ flowId, handlingValves: Object.freeze(handlingValves), valveSources: Object.freeze(valveSources), sharedWithOtherFlows: Object.freeze(sharedWithOtherFlows), configured: handlingValves.length > 0, notes: Object.freeze(notes) });
}
function alarmHandlingValvesRaw(flowId) {
  const definition = processes.find((p) => p.id === flowId);
  const devices = /* @__PURE__ */ new Set([...definition?.stages.flatMap((s) => s.equipment) ?? [], ...branchEquipment(flowId)]);
  return [...devices].filter((id) => /^[MHC]\d+/i.test(id)).sort();
}
function createAlarmTracker(flowId) {
  return Object.freeze({ config: alarmHandlingConfig(flowId), level: "none", raisedAtLevel: "none", closedAfterAlarm: Object.freeze([]), ignoredFrames: 0 });
}
function feedAlarm(tracker, frame) {
  if (frame.origin !== "manual") return Object.freeze({ ...tracker, ignoredFrames: tracker.ignoredFrames + 1 });
  const reading = frame.changes["Lit101"];
  const observed = lit101AlarmLevel(typeof reading === "number" ? reading : Number.NaN);
  const level = rank(observed) > rank(tracker.level) ? observed : tracker.level;
  const raisedAtLevel = rank(observed) > rank(tracker.raisedAtLevel) ? observed : tracker.raisedAtLevel;
  const escalated = rank(observed) > rank(tracker.raisedAtLevel) && observed !== "none";
  const closed = new Set(escalated ? [] : tracker.closedAfterAlarm);
  if (level !== "none") for (const valve of tracker.config.handlingValves) {
    const value = frame.changes[valve];
    if (typeof value === "number" && value < 0.01) closed.add(valve);
  }
  return Object.freeze({ ...tracker, level, raisedAtLevel, closedAfterAlarm: Object.freeze([...closed].sort()) });
}
function settleAlarm(tracker) {
  const valves = tracker.config.handlingValves;
  if (tracker.raisedAtLevel === "none") {
    return Object.freeze({ flowId: tracker.config.flowId, level: "none", configured: tracker.config.configured, handlingValves: valves, handledValves: Object.freeze([]), unhandledValves: Object.freeze([...valves]), handled: true, penalty: 0, penaltyProvisional: true });
  }
  if (!tracker.config.configured) {
    return Object.freeze({ flowId: tracker.config.flowId, level: tracker.raisedAtLevel, configured: false, handlingValves: valves, handledValves: Object.freeze([]), unhandledValves: Object.freeze([]), handled: false, penalty: 0, penaltyProvisional: true });
  }
  const unhandled = valves.filter((v) => !tracker.closedAfterAlarm.includes(v));
  const handled = unhandled.length === 0;
  return Object.freeze({
    flowId: tracker.config.flowId,
    level: tracker.raisedAtLevel,
    configured: true,
    handlingValves: valves,
    handledValves: Object.freeze(valves.filter((v) => tracker.closedAfterAlarm.includes(v))),
    unhandledValves: Object.freeze(unhandled),
    handled,
    penalty: handled ? 0 : ALARM_PENALTY[tracker.raisedAtLevel === "highHigh" ? "highHigh" : "high"],
    penaltyProvisional: true
  });
}
function frameFromRuntime(runtime, origin = "manual") {
  const changes = {};
  for (const [id, active] of Object.entries(runtime.devices)) if (typeof active === "boolean") changes[id] = active ? 1 : 0;
  for (const [id, reading] of Object.entries(runtime.sensors)) {
    if (reading && typeof reading.valuePercentVv === "number" && Number.isFinite(reading.valuePercentVv)) changes[id] = reading.valuePercentVv;
  }
  for (const [id, value] of Object.entries(runtime.measurements)) if (typeof value === "number" && Number.isFinite(value)) changes[id] = value;
  return Object.freeze({ origin, changes: Object.freeze(changes) });
}
function createScoringSession(flowId, options = {}) {
  const definition = options.definition ?? assessmentByFlow(flowId);
  if (!definition) throw new Error(`No assessment definition for flow: ${flowId}`);
  return Object.freeze({
    flowId,
    definition,
    run: createRun(definition, { acceptOrigins: options.acceptOrigins }),
    alarm: createAlarmTracker(flowId),
    ignoredEvents: 0,
    appliedEvents: 0
  });
}
function applyEvent(session, event) {
  if (event.type !== "device-changed" || event.origin !== "manual") {
    return Object.freeze({ ...session, ignoredEvents: session.ignoredEvents + 1 });
  }
  const frame = Object.freeze({ origin: "manual", changes: Object.freeze({ [event.businessId]: event.active ? 1 : 0 }) });
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: session.appliedEvents + 1
  });
}
function applySensors(session, values, origin = "manual") {
  const changes = {};
  for (const [name, value] of Object.entries(values)) if (typeof value === "number" && Number.isFinite(value)) changes[name] = value;
  const frame = Object.freeze({ origin, changes: Object.freeze(changes) });
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: origin === "manual" ? session.appliedEvents + 1 : session.appliedEvents,
    ignoredEvents: origin === "manual" ? session.ignoredEvents : session.ignoredEvents + 1
  });
}
function applyRuntimeSnapshot(session, runtime, origin = "manual") {
  const frame = frameFromRuntime(runtime, origin);
  return Object.freeze({
    ...session,
    run: feed(session.definition, session.run, frame),
    alarm: feedAlarm(session.alarm, frame),
    appliedEvents: origin === "manual" ? session.appliedEvents + 1 : session.appliedEvents,
    ignoredEvents: origin === "manual" ? session.ignoredEvents : session.ignoredEvents + 1
  });
}
function settleSession(session) {
  const assessment = collect(session.definition, session.run);
  const alarm = settleAlarm(session.alarm);
  return Object.freeze({
    flowId: session.flowId,
    definitionId: session.definition.id,
    assessment,
    alarm,
    penalty: alarm.penalty,
    finalScore: Math.max(0, assessment.score - alarm.penalty),
    maxScore: assessment.maxScore
  });
}
function isBunkeringFlow(processId) {
  return processId === "bunkering" || processId === "bunkering-purge";
}
function chainHits(pair, chain, edgeIdOf) {
  const [from, to] = pair;
  const hits = [];
  for (let index = 0; index < chain.length - 1; index += 1) {
    if (chain[index] === from && chain[index + 1] === to) hits.push({ edgeId: edgeIdOf(index), forward: true });
    else if (chain[index] === to && chain[index + 1] === from) hits.push({ edgeId: edgeIdOf(index), forward: false });
  }
  return hits;
}
function bunkeringHits(pair, flowId) {
  const [from, to] = pair;
  const hits = [
    ...chainHits(pair, inletTags[flowId], (index) => `${flowId}.pipe.inlet.${index + 2}`),
    ...chainHits(pair, ventTags, (index) => `${flowId}.pipe.vent.${index + 2}`)
  ];
  const inletLast = inletTags[flowId][inletTags[flowId].length - 1];
  const ventLast = ventTags[ventTags.length - 1];
  if (inletLast === from && to === "T101" || inletLast === to && from === "T101") hits.push({ edgeId: `${flowId}.pipe.tank-in`, forward: inletLast === from });
  if (ventLast === from && to === "GASBOUND" || ventLast === to && from === "GASBOUND") hits.push({ edgeId: `${flowId}.pipe.gas-boundary`, forward: ventLast === from });
  return hits;
}
const SHORE_PAIRS = Object.freeze({
  "V1004>M1005": { edgeId: "shore.pipe.v1004-m1005", forward: true },
  "M1005>M1001": { edgeId: "shore.pipe.m1005-split", forward: true, approximate: "junction-passthrough" },
  "M1001>Rg001": { edgeId: "shore.pipe.m1001-rg001", forward: true },
  "Rg001>V1603": { edgeId: "shore.pipe.rg001-v1603", forward: true },
  "M1005>M1002": { edgeId: "shore.pipe.m1005-split", forward: true, approximate: "junction-passthrough" },
  "M1002>Rg002": { edgeId: "shore.pipe.m1002-rg002", forward: true },
  "Rg002>V1604": { edgeId: "shore.pipe.rg002-v1604", forward: true }
});
function shoreHits(pair) {
  const [from, to] = pair;
  const direct = SHORE_PAIRS[`${from}>${to}`];
  if (direct) return [direct];
  const reversed = SHORE_PAIRS[`${to}>${from}`];
  if (reversed) return [{ ...reversed, forward: false }];
  return [];
}
function branchHits(pair, processId) {
  const hits = [];
  for (const branch2 of branches[processId] ?? []) {
    for (const segment of branchSegmentPairs(branch2)) {
      if (segment.fromTag === void 0 || segment.toTag === void 0) continue;
      const forward = segment.fromTag === pair[0] && segment.toTag === pair[1];
      const reverse = segment.fromTag === pair[1] && segment.toTag === pair[0];
      if (!forward && !reverse) continue;
      hits.push({ edgeId: segment.edgeId, forward, branchId: branch2.id });
    }
  }
  return hits;
}
function resolveFlowEdges(pair, processId) {
  if (isBunkeringFlow(processId)) return bunkeringHits(pair, processId);
  if (processId === "shore-inerting") return shoreHits(pair);
  return branchHits(pair, processId);
}
function resolveFlowEdge(pair, processId) {
  return resolveFlowEdges(pair, processId)[0];
}
function hasCoreTopology(processId) {
  if (isBunkeringFlow(processId)) return true;
  if (processId === "shore-inerting") return true;
  return (branches[processId] ?? []).length > 0;
}
const PORTS$1 = Object.freeze(["left", "right", "top", "bottom"]);
const deviceNode = (businessId) => `dev:${businessId}`;
const endNode = (node) => node;
function buildPortTopology(binding) {
  const issues = [];
  if (!binding || binding.schemaVersion !== 1) throw new TypeError("Unsupported port binding");
  if (!binding.flowId) issues.push({ code: "missing-flow", detail: "绑定缺少 flowId" });
  if (!binding.source?.node || !binding.source.medium) issues.push({ code: "missing-source", detail: "绑定缺少 source" });
  const states = {};
  for (const device of binding.devices) {
    if (!device.businessId) issues.push({ code: "missing-device-id", detail: "存在无 businessId 的设备" });
    states[device.businessId] = device.active === true;
    for (const route of device.routes) {
      if (!PORTS$1.includes(route.from) || !PORTS$1.includes(route.to)) issues.push({ code: "invalid-route-port", detail: `${device.businessId} 路由端口非法 ${route.from}→${route.to}` });
      if (route.from === route.to) issues.push({ code: "self-route", detail: `${device.businessId} 路由两端相同` });
    }
  }
  const nodes = [];
  const known = new Set(binding.devices.map((d) => d.businessId));
  nodes.push({ id: binding.source.node, kind: "source", ports: ["out"], medium: binding.source.medium, driven: binding.source.active === true });
  for (const sink of binding.sinks) {
    const ports = /* @__PURE__ */ new Set();
    for (const edge of binding.edges) {
      if (edge.from.node === sink) ports.add(edge.from.port);
      if (edge.to.node === sink) ports.add(edge.to.port);
    }
    nodes.push({ id: sink, kind: "sink", ports: [...ports] });
  }
  for (const device of binding.devices) {
    const ports = /* @__PURE__ */ new Set();
    for (const route of device.routes) {
      ports.add(route.from);
      ports.add(route.to);
    }
    for (const edge of binding.edges) {
      if (edge.from.node === deviceNode(device.businessId)) ports.add(edge.from.port);
      if (edge.to.node === deviceNode(device.businessId)) ports.add(edge.to.port);
    }
    nodes.push({
      id: deviceNode(device.businessId),
      kind: "valve",
      businessId: device.businessId,
      ports: [...ports],
      routes: device.routes.map((route) => ({ from: route.from, to: route.to }))
    });
  }
  const edgeIds = /* @__PURE__ */ new Set();
  const edges = [];
  for (const edge of binding.edges) {
    if (!edge.id) issues.push({ code: "missing-edge-id", detail: "存在无 id 的边" });
    else if (edgeIds.has(edge.id)) issues.push({ code: "duplicate-edge-id", detail: `边 id 重复：${edge.id}` });
    edgeIds.add(edge.id);
    for (const end of [edge.from, edge.to]) {
      if (end.node !== binding.source.node && !binding.sinks.includes(end.node) && !known.has(end.node.replace(/^dev:/, ""))) {
        issues.push({ code: "dangling-edge-end", detail: `${edge.id} 指向未知节点 ${end.node}` });
        continue;
      }
      if (!PORTS$1.includes(end.port) && end.node !== binding.source.node && !binding.sinks.includes(end.node)) {
        issues.push({ code: "invalid-edge-port", detail: `${edge.id} 使用非法端口 ${end.port}` });
      }
    }
    edges.push({ id: edge.id, from: { node: endNode(edge.from.node), port: edge.from.port }, to: { node: endNode(edge.to.node), port: edge.to.port }, medium: "*" });
  }
  return Object.freeze({ topology: { schemaVersion: 1, nodes, edges }, states, issues: Object.freeze(issues) });
}
function resolvePortBinding(binding) {
  const { topology, states, issues } = buildPortTopology(binding);
  if (issues.length) return Object.freeze({ issues, edges: Object.freeze({}) });
  const resolved = resolveTopology(topology, states);
  const edges = {};
  for (const edge of binding.edges) {
    const state = resolved[edge.id];
    edges[edge.id] = Object.freeze({ filled: state?.filled === true, flowing: state?.flowing === true });
  }
  return Object.freeze({ issues: Object.freeze([]), edges: Object.freeze(edges) });
}
function fnv1a(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
function physicalEdgeKey(a, b) {
  return [`${a.businessId}:${a.port}`, `${b.businessId}:${b.port}`].sort().join(">");
}
function physicalEdgeId(a, b) {
  return `edge.${fnv1a(physicalEdgeKey(a, b))}`;
}
function revisionOf(text) {
  return fnv1a(text);
}
function requirement(name, fromBusiness, fromPort, toBusiness, toPort) {
  const from = { businessId: fromBusiness, port: fromPort };
  const to = { businessId: toBusiness, port: toPort };
  return { id: `${fromBusiness}:${fromPort}>${toBusiness}:${toPort}`, coreEdgeId: physicalEdgeId(from, to), name, from, to };
}
const FLOW_EDGES = Object.freeze({
  "shore-inerting": [
    requirement("氮源至进气阀", "NitrogenSupply", "right", "V1004", "left"),
    requirement("进气阀至三通", "V1004", "right", "M1005", "left"),
    requirement("三通至分流点", "M1005", "right", "SPLIT", "left"),
    requirement("分流至气相阀", "SPLIT", "right", "M1001", "left"),
    requirement("气相阀至调节阀", "M1001", "right", "Rg001", "left"),
    requirement("调节阀至排放阀", "Rg001", "right", "V1603", "left"),
    requirement("气相排放边界", "V1603", "right", "GAS", "left"),
    requirement("分流至液相阀", "SPLIT", "right", "M1002", "left"),
    requirement("液相阀至调节阀", "M1002", "right", "Rg002", "left"),
    requirement("调节阀至排放阀", "Rg002", "right", "V1604", "left"),
    requirement("液相排放边界", "V1604", "right", "LIQUID", "left")
  ],
  "bunkering-purge": [
    requirement("氮源至进气阀", "NitrogenSupply", "right", "V1701", "left"),
    requirement("进气阀至单向阀", "V1701", "right", "C1701", "left"),
    requirement("单向阀至扫气阀", "C1701", "right", "V1702", "left"),
    requirement("扫气阀至滤器", "V1702", "right", "H1710", "left"),
    requirement("滤器至滤器", "H1710", "right", "H1242", "left"),
    requirement("滤器至滤器", "H1242", "right", "H1243", "left"),
    requirement("滤器至阀", "H1243", "right", "V1609", "left"),
    requirement("阀至干燥器", "V1609", "right", "D1604", "left"),
    requirement("干燥器至阀", "D1604", "right", "M1602", "left"),
    requirement("阀至透气阀", "M1602", "right", "V1602", "left"),
    requirement("透气阀至加注阀", "V1602", "right", "M1102", "left"),
    requirement("加注阀至 T101", "M1102", "right", "T101", "left"),
    requirement("T101 至放空阀", "T101", "right", "M1101", "left"),
    requirement("放空阀至阀", "M1101", "right", "V1601", "left"),
    requirement("阀至调节阀", "V1601", "right", "M1601", "left"),
    requirement("调节阀至阻火器", "M1601", "right", "Rg001", "left"),
    requirement("阻火器至阀", "Rg001", "right", "M1001", "left"),
    requirement("阀至阀", "M1001", "right", "M1006", "left"),
    requirement("阀至排放阀", "M1006", "right", "V1001", "left"),
    requirement("气相排放边界", "V1001", "right", "GASBOUND", "left")
  ]
});
function flowEdgeRequirements(flowId) {
  return FLOW_EDGES[flowId] ?? [];
}
const PORTS = ["left", "right", "top", "bottom"];
function publishSceneEdges(input) {
  const issues = [];
  const edges = [];
  const seenPipe = /* @__PURE__ */ new Set();
  const seenEndpoint = /* @__PURE__ */ new Map();
  if (!input.flowId.trim()) issues.push({ code: "missing-flow-id", detail: "流程缺少 flowId" });
  for (const pipe of input.pipes) {
    const label = pipe.pipeId || "(未命名管道)";
    if (!pipe.pipeId) issues.push({ code: "missing-pipe-id", detail: "管道缺少场景内 pipeId" });
    else if (seenPipe.has(pipe.pipeId)) issues.push({ code: "duplicate-pipe-id", detail: `管道重复：${pipe.pipeId}`, pipeId: pipe.pipeId });
    seenPipe.add(pipe.pipeId);
    for (const endpoint of [pipe.from, pipe.to]) {
      if (!endpoint.businessId) issues.push({ code: "missing-business-id", detail: `${label} 的端点没有业务位号`, pipeId: pipe.pipeId });
      if (!PORTS.includes(endpoint.port)) issues.push({ code: "invalid-port", detail: `${label} 使用了非法端口 ${String(endpoint.port)}`, pipeId: pipe.pipeId });
    }
    const key2 = physicalEdgeKey(pipe.from, pipe.to);
    const existing = seenEndpoint.get(key2);
    const valid = pipe.from.businessId && pipe.to.businessId && PORTS.includes(pipe.from.port) && PORTS.includes(pipe.to.port);
    if (existing) issues.push({ code: "duplicate-endpoints", detail: `${label} 与 ${existing} 对应同一条物理边，无法重复映射`, pipeId: pipe.pipeId });
    else if (valid) seenEndpoint.set(key2, label);
    if (valid && !existing) {
      edges.push({
        pipeId: pipe.pipeId,
        coreEdgeId: physicalEdgeId(pipe.from, pipe.to),
        from: { ...pipe.from },
        to: { ...pipe.to }
      });
    }
  }
  const revision = revisionOf(edges.map((edge) => `${edge.pipeId}=${edge.coreEdgeId}`).sort().join("|"));
  return { schemaVersion: 1, flowId: input.flowId, revision, edges, issues };
}
function publishFlowEdges(input) {
  const base = publishSceneEdges(input);
  const required = flowEdgeRequirements(input.flowId);
  const issues = [...base.issues];
  if (!required.length) issues.push({ code: "unknown-flow", detail: `核心没有流程 ${input.flowId} 的物理边清单` });
  const matched = [];
  const missing = [];
  const usedPipes = /* @__PURE__ */ new Set();
  for (const requirement2 of required) {
    const edge = base.edges.find((candidate) => physicalEdgeKey(candidate.from, candidate.to) === physicalEdgeKey(requirement2.from, requirement2.to));
    if (!edge) missing.push(requirement2);
    else {
      matched.push({ requirement: requirement2, edge });
      usedPipes.add(edge.pipeId);
    }
  }
  for (const requirement2 of missing) {
    issues.push({ code: "missing-flow-edge", detail: `流程缺少必需边：${requirement2.name}（${requirement2.id}）` });
  }
  const extra = base.edges.filter((edge) => !usedPipes.has(edge.pipeId));
  const revision = revisionOf([...required.map((item) => item.coreEdgeId)].sort().join("|"));
  return { ...base, revision, required, matched, missing, extra, issues };
}
const ALARM_RULESET_VERSION = "2026-02-2";
const DEFAULT_LIT101_CAPACITY_MM = 2900;
const WPF_SENSORS = Object.freeze([
  { id: "Pit7A", unit: "Pa", range: [-100, 50], highAlert: -50, source: "ISensorManager.cs:204-217", mapping: "gap" },
  { id: "Pit66", unit: "MPa", range: [0, 25], lowAlert: 1.5, highAlert: 15, source: "ISensorManager.cs:219-232", mapping: "gap" },
  { id: "Pit67", unit: "MPa", range: [0, 2.5], lowAlert: 0.7, highAlert: 1.2, source: "ISensorManager.cs:234-247", mapping: "gap" },
  { id: "Do71", unit: "PercentageVv", range: [0, 30], highAlert: 5, highTrigger: 5, source: "ISensorManager.cs:249-262", mapping: "gap" },
  { id: "Do701", unit: "PercentageVv", range: [0, 30], source: "ISensorManager.cs:264-277", mapping: "gap" },
  { id: "Do702", unit: "PercentageVv", range: [0, 30], source: "ISensorManager.cs:279-292", mapping: "gap" },
  { id: "Pit101", unit: "KPa", range: [-25, 25], lowAlert: 3, highAlert: 18, source: "ISensorManager.cs:295-308", mapping: "gap" },
  { id: "Tit101", unit: "Temperature", range: [-20, 80], lowAlert: 5, highAlert: 45, source: "ISensorManager.cs:310-323", mapping: "gap" },
  { id: "Lit101", unit: "Level", range: [0, 2e3], lowTrigger: 100, highAlert: 1960, highTrigger: 1960, source: "ISensorManager.cs:325-338", mapping: "mapped" },
  { id: "Lit102", unit: "Level", range: [0, 2e3], lowAlert: 400, highAlert: 1900, source: "ISensorManager.cs:340-353", mapping: "gap" },
  { id: "Do101", unit: "PercentageVv", range: [0, 30], highAlert: 8, source: "ISensorManager.cs:355-368", mapping: "mapped" },
  { id: "Tit21", unit: "Temperature", range: [-20, 80], source: "ISensorManager.cs:370-383", mapping: "gap" },
  { id: "Fq101", unit: "FlowSpeed", range: [0, 3e3], lowTrigger: 300, lowAlert: 300, source: "ISensorManager.cs:385-398", mapping: "gap" },
  { id: "Pit1A", unit: "Pa", range: [-100, 50], highAlert: -50, source: "ISensorManager.cs:401-413", mapping: "gap" },
  { id: "Di11", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:415-428", mapping: "gap" },
  { id: "Pit2A", unit: "Pa", range: [-100, 50], highAlert: -50, source: "ISensorManager.cs:431-443", mapping: "gap" },
  { id: "Pit41", unit: "KPa", range: [-1, 1], lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: "ISensorManager.cs:445-458", mapping: "gap" },
  { id: "Di41", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:460-473", mapping: "gap" },
  { id: "Pit31", unit: "Bar", range: [0, 10], lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: "ISensorManager.cs:476-489", mapping: "gap" },
  { id: "Pit32", unit: "Bar", range: [0, 10], lowTrigger: -50, lowAlert: -50, highAlert: 0, highTrigger: 0, source: "ISensorManager.cs:491-504", mapping: "gap" },
  { id: "Di31", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:506-519", mapping: "gap" },
  { id: "Di32", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:521-534", mapping: "gap" },
  { id: "Ef101", unit: "FlowSpeed", range: [0, 2], source: "ISensorManager.cs:536-549", mapping: "gap" },
  { id: "Ef102", unit: "FlowSpeed", range: [0, 2], source: "ISensorManager.cs:551-564", mapping: "gap" },
  { id: "Er101", unit: "Revolution", range: [0, 500], source: "ISensorManager.cs:566-579", mapping: "gap" },
  { id: "Er102", unit: "Revolution", range: [0, 500], source: "ISensorManager.cs:581-594", mapping: "gap" },
  { id: "Et101", unit: "Temperature", range: [0, 500], source: "ISensorManager.cs:596-609", mapping: "gap" },
  { id: "Et102", unit: "Temperature", range: [0, 500], source: "ISensorManager.cs:611-624", mapping: "gap" },
  { id: "Ep101", unit: "Power", range: [0, 1e3], source: "ISensorManager.cs:626-639", mapping: "gap" },
  { id: "Ep102", unit: "Power", range: [0, 1e3], source: "ISensorManager.cs:641-654", mapping: "gap" },
  { id: "Pit61", unit: "Bar", range: [0, 10], lowTrigger: 3, lowAlert: 3, highAlert: 10, source: "ISensorManager.cs:657-670", mapping: "gap" },
  { id: "Pit62", unit: "Bar", range: [0, 10], lowTrigger: 3, lowAlert: 3, highAlert: 10, source: "ISensorManager.cs:672-685", mapping: "gap" },
  { id: "Pit72", unit: "Bar", range: [0, 10], lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: "ISensorManager.cs:687-700", mapping: "gap" },
  { id: "Di61", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:702-715", mapping: "gap" },
  { id: "Pit42", unit: "Bar", range: [0, 10], lowAlert: 3, source: "ISensorManager.cs:718-731", mapping: "gap" },
  { id: "Tit41", unit: "Temperature", range: [-20, 80], lowAlert: 5, source: "ISensorManager.cs:733-746", mapping: "gap" },
  { id: "Tit42", unit: "Temperature", range: [-20, 80], lowAlert: 15, highAlert: 45, source: "ISensorManager.cs:748-761", mapping: "gap" },
  { id: "Pit75", unit: "Bar", range: [0, 10], lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: "ISensorManager.cs:763-776", mapping: "gap" },
  { id: "Pit501", unit: "KPa", range: [-25, 25], lowAlert: 3, highAlert: 18, source: "ISensorManager.cs:779-792", mapping: "gap" },
  { id: "Pit51", unit: "Bar", range: [0, 10], source: "ISensorManager.cs:794-807", mapping: "gap" },
  { id: "Lit51", unit: "Level", range: [0, 2e3], highAlert: 1900, source: "ISensorManager.cs:809-822", mapping: "gap" },
  { id: "Di401", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:825-838", mapping: "gap" },
  { id: "Pit21", unit: "Bar", range: [0, 10], lowAlert: 3, highAlert: 9.5, source: "ISensorManager.cs:841-854", mapping: "gap" },
  { id: "Pit22", unit: "Bar", range: [0, 10], source: "ISensorManager.cs:856-869", mapping: "gap" },
  { id: "Pit23", unit: "Bar", range: [0, 10], highAlert: 10, source: "ISensorManager.cs:871-884", mapping: "gap" },
  { id: "Pit71", unit: "Bar", range: [0, 10], lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: "ISensorManager.cs:886-899", mapping: "gap" },
  { id: "Pit73", unit: "Bar", range: [0, 10], lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: "ISensorManager.cs:901-914", mapping: "gap" },
  { id: "Pit74", unit: "Bar", range: [0, 10], lowTrigger: 3.5, lowAlert: 4, highAlert: 8, source: "ISensorManager.cs:916-929", mapping: "gap" },
  { id: "Tit22", unit: "Temperature", range: [-20, 80], lowAlert: 15, highAlert: 45, source: "ISensorManager.cs:931-944", mapping: "gap" },
  { id: "Tit23", unit: "Temperature", range: [-20, 80], lowAlert: 15, highAlert: 45, source: "ISensorManager.cs:946-959", mapping: "gap" },
  { id: "Pit24", unit: "KPa", range: [-1, 1], lowAlert: -50, highAlert: 0, source: "ISensorManager.cs:962-975", mapping: "gap" },
  { id: "Di13", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:977-990", mapping: "gap" },
  { id: "Di14", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:992-1005", mapping: "gap" },
  { id: "Di21", unit: "PercentageLel", range: [0, 100], highAlert: 20, highTrigger: 40, source: "ISensorManager.cs:1007-1020", mapping: "gap" },
  { id: "Do21", unit: "PercentageVv", range: [0, 30], lowAlert: 19.5, source: "ISensorManager.cs:1022-1035", mapping: "gap" },
  { id: "Pit0", unit: "KPa", range: [-70, 10], source: "ISensorManager.cs:1037-1050", mapping: "gap" },
  { id: "Pm61", unit: "Bar", range: [0, 16], source: "ISensorManager.cs:1051-1064", mapping: "gap" },
  { id: "Pm62", unit: "Bar", range: [0, 16], source: "ISensorManager.cs:1066-1079", mapping: "gap" },
  { id: "Pm63", unit: "Bar", range: [0, 16], source: "ISensorManager.cs:1081-1094", mapping: "gap" },
  { id: "Pm64", unit: "Bar", range: [0, 16], source: "ISensorManager.cs:1096-1109", mapping: "gap" },
  { id: "Do201", unit: "PercentageVv", range: [0, 100], source: "ISensorManager.cs:1110-1123", mapping: "mapped" },
  { id: "Do202", unit: "PercentageVv", range: [0, 100], source: "ISensorManager.cs:1124-1137", mapping: "mapped" },
  { id: "Do203", unit: "PercentageVv", range: [0, 100], source: "ISensorManager.cs:1138-1151", mapping: "mapped" }
]);
const units = Object.freeze({
  Level: "mm",
  Temperature: "℃",
  Bar: "Bar",
  KPa: "KPa",
  MPa: "MPa",
  Pa: "Pa",
  PercentageLel: "%LEL",
  PercentageVv: "%V/V",
  FlowSpeed: "kg/h",
  Revolution: "RPM",
  Power: "KW"
});
const thresholdRules = [
  { key: "lowTrigger", comparison: "lte", level: "Critical", label: "低报触发" },
  { key: "lowAlert", comparison: "lte", level: "Medium", label: "低报警" },
  { key: "highAlert", comparison: "gte", level: "High", label: "高报警" },
  { key: "highTrigger", comparison: "gte", level: "Critical", label: "高报触发" }
];
function buildAlarmRules(options = {}) {
  const capacity = options.lit101CapacityMm ?? DEFAULT_LIT101_CAPACITY_MM;
  if (!Number.isFinite(capacity) || capacity <= 0) throw new RangeError(`Invalid Lit101 capacity: ${String(capacity)}`);
  const rules = [];
  for (const sensor of WPF_SENSORS) {
    if (sensor.id === "Lit101") continue;
    const unit = units[sensor.unit] ?? "";
    for (const definition of thresholdRules) {
      const threshold = sensor[definition.key];
      if (threshold === void 0) continue;
      rules.push({
        id: `${sensor.id}.${definition.key}`,
        kind: "sensor-threshold",
        level: definition.level,
        groupKey: `sensor:${sensor.id}`,
        sensorId: sensor.id,
        comparison: definition.comparison,
        threshold,
        clearBelow: definition.comparison === "gte" ? threshold : void 0,
        clearAbove: definition.comparison === "lte" ? threshold : void 0,
        unit,
        message: `${sensor.id} ${definition.label}：{value} ${unit}（阈值 ${threshold} ${unit}）`,
        source: `${sensor.source} · WPF ${definition.label}`,
        evidence: "wpf",
        latching: false,
        autoAction: false,
        mapping: sensor.mapping
      });
    }
  }
  for (const definition of [{ percent: 95, level: "High", label: "高报" }, { percent: 98, level: "Critical", label: "高高报" }]) {
    const threshold = capacity * definition.percent / 100;
    rules.push({
      id: `Lit101.${definition.percent}`,
      kind: "sensor-threshold",
      level: definition.level,
      groupKey: "sensor:Lit101",
      sensorId: "Lit101",
      comparison: "gte",
      threshold,
      clearBelow: threshold,
      unit: "mm",
      message: `Lit101 液位${definition.label}：{value} mm（${definition.percent}% × ${capacity} mm = ${threshold} mm）`,
      source: `用户确认：Lit101 容量 ${capacity} mm，${definition.percent}% 报警（WPF 原为 2000 mm / 1960 mm，不采用）`,
      evidence: "user-confirmed",
      latching: false,
      autoAction: false,
      mapping: "mapped"
    });
  }
  return Object.freeze(rules);
}
const ALARM_RULES = buildAlarmRules();
function alarmRuleset(version = ALARM_RULESET_VERSION, options = {}) {
  if (version !== ALARM_RULESET_VERSION) throw new Error(`Unknown alarm ruleset: ${version}`);
  return buildAlarmRules(options);
}
const WPF_AUTO_ACTIONS = Object.freeze([
  { id: "auto.b11.open", trigger: "Pit101 > 16 Bar 且 B11 关闭", action: "打开 B11", source: "Rulesets/自动控制Ruleset.cs", enabled: false },
  { id: "auto.b11.close", trigger: "Pit101 < 14 Bar 且 B11 打开", action: "关闭 B11", source: "Rulesets/自动控制Ruleset.cs", enabled: false },
  { id: "auto.lit101.close-valves", trigger: "Lit101 HighTrigger", action: "关闭 M1102、M1602", source: "Rulesets/自动控制Ruleset.cs", enabled: false },
  { id: "auto.t101.slowdown", trigger: "T101 > 95%", action: "加注速率 0.1 并提示", source: "Ticktocks/TriggerTicktock.cs", enabled: false },
  { id: "auto.t101.stop", trigger: "T101 > 98%", action: "关闭 M1102", source: "Ticktocks/TriggerTicktock.cs", enabled: false },
  { id: "auto.pump.standby", trigger: "P101/P102 IsError", action: "备用泵切换", source: "Services/IErrorAutoTriggerService.cs", enabled: false },
  { id: "auto.pump.both-fault", trigger: "P101 且 P102 IsError", action: "关闭 M1201", source: "Services/IErrorAutoTriggerService.cs", enabled: false },
  { id: "auto.fan.standby", trigger: "风机 IsError", action: "主备风机切换", source: "Services/IErrorAutoTriggerService.cs", enabled: false }
]);
const severityRank = { Info: 0, Caution: 1, Medium: 2, High: 3, Critical: 4 };
function format(rule2, value) {
  return rule2.message.replace("{value}", value === void 0 ? "—" : String(Number(value.toFixed(2))));
}
function isActive(rule2, value, wasActive) {
  if (rule2.comparison === "gte") return wasActive ? value >= (rule2.clearBelow ?? rule2.threshold ?? 0) : value >= (rule2.threshold ?? 0);
  return wasActive ? value <= (rule2.clearAbove ?? rule2.threshold ?? 0) : value <= (rule2.threshold ?? 0);
}
function groupOf(rule2) {
  if (rule2.kind === "sensor-threshold") return `sensor:${rule2.sensorId}`;
  if (rule2.kind === "device-fault") return `device:${rule2.businessId}`;
  return `fact:${rule2.fact ?? rule2.id}`;
}
function evaluateAlarms(state, rules, input) {
  const groups = /* @__PURE__ */ new Map();
  for (const rule2 of rules) {
    const key2 = groupOf(rule2);
    groups.set(key2, [...groups.get(key2) ?? [], rule2]);
  }
  const active = { ...state.active };
  const events = [];
  for (const [groupKey, groupRules] of groups) {
    const previous = active[groupKey];
    const satisfied = [];
    let unknown = false;
    for (const rule2 of groupRules) {
      if (rule2.kind === "sensor-threshold") {
        const value = input.sensors?.[rule2.sensorId ?? ""];
        if (value === void 0) {
          unknown = true;
          continue;
        }
        if (isActive(rule2, value, previous?.ruleId === rule2.id)) satisfied.push({ rule: rule2, value });
        continue;
      }
      if (rule2.kind === "device-fault") {
        const device = input.devices?.[rule2.businessId ?? ""];
        if (!device) {
          unknown = true;
          continue;
        }
        if (rule2.expect === "disabled" ? device.enabled === false : device.error === true) satisfied.push({ rule: rule2 });
        continue;
      }
      if (input.facts?.[rule2.fact ?? ""] === true) satisfied.push({ rule: rule2 });
    }
    if (unknown && satisfied.length === 0) continue;
    const chosen = [...satisfied].sort((left, right) => severityRank[right.rule.level] - severityRank[left.rule.level])[0];
    if (!chosen) {
      if (previous) {
        events.push({ seq: events.length + 1, at: input.at, type: "cleared", ruleId: previous.ruleId, groupKey, level: previous.level });
        delete active[groupKey];
      }
      continue;
    }
    const message = format(chosen.rule, chosen.value);
    if (previous && previous.ruleId === chosen.rule.id) {
      if (previous.message !== message) active[groupKey] = { ...previous, message, value: chosen.value };
      continue;
    }
    events.push({
      seq: events.length + 1,
      at: input.at,
      type: previous ? severityRank[chosen.rule.level] > severityRank[previous.level] ? "escalated" : "triggered" : "triggered",
      ruleId: chosen.rule.id,
      groupKey,
      level: chosen.rule.level,
      value: chosen.value,
      message,
      source: chosen.rule.source,
      evidence: chosen.rule.evidence,
      mapping: chosen.rule.mapping,
      threshold: chosen.rule.threshold
    });
    active[groupKey] = {
      ruleId: chosen.rule.id,
      level: chosen.rule.level,
      message,
      value: chosen.value,
      since: input.at,
      acknowledged: false,
      source: chosen.rule.source,
      evidence: chosen.rule.evidence,
      mapping: chosen.rule.mapping,
      threshold: chosen.rule.threshold
    };
  }
  return { state: Object.freeze({ rulesetVersion: state.rulesetVersion, active: Object.freeze(active) }), events };
}
function applyAlarmEvent(state, event) {
  const active = { ...state.active };
  if (event.type === "cleared") delete active[event.groupKey];
  else if (event.type === "triggered" || event.type === "escalated") {
    active[event.groupKey] = {
      ruleId: event.ruleId,
      level: event.level ?? "High",
      message: event.message ?? "",
      value: event.value,
      since: event.at,
      acknowledged: false,
      source: event.source ?? "",
      evidence: event.evidence ?? "wpf",
      mapping: event.mapping ?? "gap",
      threshold: event.threshold
    };
  } else {
    const current = active[event.groupKey];
    if (current) active[event.groupKey] = { ...current, acknowledged: true };
  }
  return Object.freeze({ rulesetVersion: state.rulesetVersion, active: Object.freeze(active) });
}
function acknowledgeAlarmEvents(state, ruleId, at) {
  const entry = Object.entries(state.active).find(([, alarm2]) => alarm2.ruleId === ruleId && !alarm2.acknowledged);
  if (!entry) return { state, events: [] };
  const [groupKey, alarm] = entry;
  const event = { seq: 1, at, type: "acknowledged", ruleId: alarm.ruleId, groupKey, level: alarm.level };
  return { state: applyAlarmEvent(state, event), events: [event] };
}
function alarmSnapshot(state) {
  return Object.freeze(Object.values(state.active).map((alarm) => ({
    code: alarm.ruleId,
    level: alarm.level,
    message: alarm.message,
    since: alarm.since,
    value: alarm.value,
    acknowledged: alarm.acknowledged,
    source: alarm.source,
    evidence: alarm.evidence,
    mapping: alarm.mapping,
    threshold: alarm.threshold
  })));
}
const ALARM_RUNTIME_VERSION = 1;
function createAlarmSession(rules = ALARM_RULES, rulesetVersion = ALARM_RULESET_VERSION) {
  return Object.freeze({
    runtimeVersion: ALARM_RUNTIME_VERSION,
    rulesetVersion,
    rules,
    state: Object.freeze({ rulesetVersion, active: Object.freeze({}) }),
    events: Object.freeze([])
  });
}
function append(session, events, state) {
  if (events.length === 0 && state === session.state) return session;
  const offset = session.events.length;
  const renumbered = events.map((event, index) => ({ ...event, seq: offset + index + 1 }));
  return Object.freeze({ ...session, state, events: Object.freeze([...session.events, ...renumbered]) });
}
function feedAlarms(session, input) {
  const result = evaluateAlarms(session.state, session.rules, input);
  return append(session, result.events, result.state);
}
function acknowledgeAlarm(session, ruleId, at) {
  const result = acknowledgeAlarmEvents(session.state, ruleId, at);
  return append(session, result.events, result.state);
}
function alarmsOf(session) {
  return alarmSnapshot(session.state);
}
function replayAlarmEvents(events, options = {}) {
  const rulesetVersion = options.rulesetVersion ?? ALARM_RULESET_VERSION;
  let session = createAlarmSession(options.rules ?? ALARM_RULES, rulesetVersion);
  const ordered = [...events].sort((left, right) => left.seq - right.seq);
  let state = session.state;
  for (const event of ordered) state = applyAlarmEvent(state, event);
  return Object.freeze({ ...session, state, events: Object.freeze(ordered.map((event) => ({ ...event }))) });
}
function replayAlarmInputs(inputs, options = {}) {
  let session = createAlarmSession(options.rules ?? ALARM_RULES, options.rulesetVersion ?? ALARM_RULESET_VERSION);
  const acknowledgements = [...options.acknowledgements ?? []].sort((left, right) => left.at - right.at);
  let cursor = 0;
  for (const input of [...inputs].sort((left, right) => left.at - right.at)) {
    while (cursor < acknowledgements.length && acknowledgements[cursor].at <= input.at) {
      const ack = acknowledgements[cursor];
      session = acknowledgeAlarm(session, ack.ruleId, ack.at);
      cursor += 1;
    }
    session = feedAlarms(session, input);
  }
  while (cursor < acknowledgements.length) {
    const ack = acknowledgements[cursor];
    session = acknowledgeAlarm(session, ack.ruleId, ack.at);
    cursor += 1;
  }
  return session;
}
const BUILTIN_CONDITIONS = Object.freeze([
  Object.freeze({ id: "init", name: "init", role: "initial", approximate: false, sha256: "82435c8b286564b0c6dd941a08ac8de1535027417bd64f06ebec15c4abd3469a", sourceName: "init.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Tit42", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 23.5 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit41", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 23.5 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "M1001", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "SystemOperateIsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "SystemOperateIsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "SystemOperateValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "jiazhu", name: "jiazhu", role: "post-inerting", approximate: true, sha256: "72b286da50ec9a2e142430de5e095eab4533207d0280331fddf07e33676b0dd0", sourceName: "jiazhu.json", data: { "Zeros": [{ "Name": "N2SealPipeForE02", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Area": 20, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true, "IsError": false } }, { "Name": "V1604", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "C1702", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1609", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "B11", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1702", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "P401", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": true, "HasContent": true, "IsError": false } }, { "Name": "FanForPit2ABackup", "Doubles": {}, "Booleans": { "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "V1210", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1442", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1212", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "FanForPit2AMaster", "Doubles": {}, "Booleans": { "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1406", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1203", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1203", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1412", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1412", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1601", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1601", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "N2SealPipeForE01", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Area": 20, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true, "IsError": false } }, { "Name": "M1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "C1701", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "A1701", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1302", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1602", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "P201", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false, "IsError": false } }, { "Name": "V1701", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1602", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1230", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1231", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1231", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1004", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "C1401", "Doubles": { "SystemOperateValveDegree": 75 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1703", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1004", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "RG001", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1401", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1401", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1232", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "P402", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false, "IsError": false } }, { "Name": "M1005", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "FanForPit7ABackup", "Doubles": {}, "Booleans": { "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 40, "Area": 20, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true, "IsError": false } }, { "Name": "H1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "P101", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false, "IsError": false } }, { "Name": "V1501", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "Engine02", "Doubles": { "Power": 882 }, "Booleans": { "SystemOperateIsStart": false, "HasFuel": false, "IsError": false, "CanEnd": true } }, { "Name": "H1432", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "C1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "C01", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "A1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1201", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "FanForPit7AMaster", "Doubles": {}, "Booleans": { "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "D1202", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1301", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1202", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1405", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1421", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1303", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1001", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1421", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1001", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "RG002", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1402", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1402", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "P202", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false, "IsError": false } }, { "Name": "M1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1214", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1006", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "RG003", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1403", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1712", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1403", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1208", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1243", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1503", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1503", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1605", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1205", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1502", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1606", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1206", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Area": 20, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true, "IsError": false } }, { "Name": "P102", "Doubles": {}, "Booleans": { "SystemOperateIsPowerOn": false, "HasContent": false, "IsError": false } }, { "Name": "D1207", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1304", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1207", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "Engine01", "Doubles": { "Power": 882 }, "Booleans": { "SystemOperateIsStart": false, "HasFuel": false, "IsError": false, "CanEnd": true } }, { "Name": "FanForPit1ABackup", "Doubles": {}, "Booleans": { "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "D1422", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1002", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1422", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1002", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1003", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1423", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1404", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1711", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1404", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "FanForPit1AMaster", "Doubles": {}, "Booleans": { "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1710", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "M1102", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "NC1101", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1603", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1241", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1102", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1411", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1603", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1411", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "D1604", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "H1242", "Doubles": { "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "V1608", "Doubles": { "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true, "IsError": false } }, { "Name": "Pit7A", "Doubles": { "RangeMin": -100, "RangeMax": 50, "SystemOperateValue": -52.919438278829766 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit51", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Do702", "Doubles": { "RangeMin": 0, "RangeMax": 30, "SystemOperateValue": 21.8 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di13", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit21", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit21", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit1A", "Doubles": { "RangeMin": -100, "RangeMax": 50, "SystemOperateValue": -59.88522531503937 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Et101", "Doubles": { "RangeMin": 0, "RangeMax": 500, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Et102", "Doubles": { "RangeMin": 0, "RangeMax": 500, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Lit101", "Doubles": { "RangeMin": 0, "RangeMax": 2e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit101", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 12.1 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit101", "Doubles": { "RangeMin": -25, "RangeMax": 25, "SystemOperateValue": 13.191991622386492 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di21", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit74", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Ep101", "Doubles": { "RangeMin": 0, "RangeMax": 1e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit62", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di11", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Ep102", "Doubles": { "RangeMin": 0, "RangeMax": 1e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit32", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 5.099733317086093 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": true, "IsLowAlertActive": false, "IsHighAlertActive": true, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": true, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": true, "IsEnableAllAlert": true } }, { "Name": "Pit71", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit501", "Doubles": { "RangeMin": -25, "RangeMax": 25, "SystemOperateValue": 0.9999999999999682 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit41", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit23", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit41", "Doubles": { "RangeMin": -1, "RangeMax": 1, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": true, "IsLowAlertActive": false, "IsHighAlertActive": true, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": true, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": true, "IsEnableAllAlert": true } }, { "Name": "Di61", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit23", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Do101", "Doubles": { "RangeMin": 0, "RangeMax": 30, "SystemOperateValue": 0.019633399339450127 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di32", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Fq101", "Doubles": { "RangeMin": 0, "RangeMax": 3e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Do21", "Doubles": { "RangeMin": 0, "RangeMax": 30, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di14", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Lit102", "Doubles": { "RangeMin": 0, "RangeMax": 2e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Do71", "Doubles": { "RangeMin": 0, "RangeMax": 30, "SystemOperateValue": 0.02 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Do701", "Doubles": { "RangeMin": 0, "RangeMax": 30, "SystemOperateValue": 21.8 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit22", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit22", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit73", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Er101", "Doubles": { "RangeMin": 0, "RangeMax": 500, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit61", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di41", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit31", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 5.099733317086093 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": true, "IsLowAlertActive": false, "IsHighAlertActive": true, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": true, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": true, "IsEnableAllAlert": true } }, { "Name": "Er102", "Doubles": { "RangeMin": 0, "RangeMax": 500, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit2A", "Doubles": { "RangeMin": -100, "RangeMax": 50, "SystemOperateValue": -51.978855009489294 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit0", "Doubles": { "RangeMin": -70, "RangeMax": 10, "SystemOperateValue": -49.999999999999986 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit67", "Doubles": { "RangeMin": 0, "RangeMax": 2.5, "SystemOperateValue": 1 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Ef101", "Doubles": { "RangeMin": 0, "RangeMax": 2, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit66", "Doubles": { "RangeMin": 0, "RangeMax": 25, "SystemOperateValue": 14.9 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit72", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Ef102", "Doubles": { "RangeMin": 0, "RangeMax": 2, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Tit42", "Doubles": { "RangeMin": -20, "RangeMax": 80, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit42", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di31", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Pit24", "Doubles": { "RangeMin": -1, "RangeMax": 1, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": true, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": true, "IsEnableAllAlert": true } }, { "Name": "Pit75", "Doubles": { "RangeMin": 0, "RangeMax": 10, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": true, "IsHighTriggerActive": false, "IsLowAlertActive": true, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": true, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": true, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Di401", "Doubles": { "RangeMin": 0, "RangeMax": 100, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }, { "Name": "Lit51", "Doubles": { "RangeMin": 0, "RangeMax": 2e3, "SystemOperateValue": 0 }, "Booleans": { "IsUpdateCutOff": false, "IsLowTriggerActive": false, "IsHighTriggerActive": false, "IsLowAlertActive": false, "IsHighAlertActive": false, "HasLowTriggerBeenActivated": false, "HasHighTriggerBeenActivated": false, "HasLowAlertBeenActivated": false, "HasHighAlertBeenActivated": false, "IsEnableAllAlert": true } }] } }),
  Object.freeze({ id: "供应扫气", name: "供应扫气", role: "process", approximate: false, sha256: "8f9293e723f259116a0f99f64d692af3a601368bd1fe7badda5d414b829c16ce", sourceName: "供应扫气.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": true, "HasFuel": true, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 87.49538819050716 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": true, "HasFuel": true, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "停止", name: "停止", role: "process", approximate: false, sha256: "9b58ac105d4e94ec219a0a4963983347cc026d1e7d603d670e58544af50733c9", sourceName: "停止.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "全回收", name: "全回收", role: "process", approximate: false, sha256: "aab806ac3c00e3f08c083a7f1e39e14d0b3dcb0e4f3c6fa76be2e74e61d30ec8", sourceName: "全回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 36.98000000000002 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "冷水", name: "冷水", role: "process", approximate: false, sha256: "9c16cf8e7dda51ad543d709ac27e86b59c8410ae38c70bc292bf75fe3f3a6438", sourceName: "冷水.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 45.48999999999996 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "加注扫气", name: "加注扫气", role: "process", approximate: false, sha256: "3ad406ec51e952c37af9089895480318b1a92a9328ad16d15754e7d15baeebcd", sourceName: "加注扫气.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 2.2400000000000015 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "加注流程", name: "加注流程", role: "process", approximate: false, sha256: "dc3e908a8655e8915f1640c06bdefa59c3cfe2ca014808d5f5ac1dfcf8073747", sourceName: "加注流程.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 1.0500000000000005 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "加注站回收", name: "加注站回收", role: "process", approximate: false, sha256: "51cdead355e7904c2dcf209ae6580de12ba7767988f65f3d53b991f40cb8d2f3", sourceName: "加注站回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 82.3599999999999 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "废液回收", name: "废液回收", role: "process", approximate: false, sha256: "947eee229bda8b0e3e288ad7561d2846f0b261c7e568fd9be29f4d5925081661", sourceName: "废液回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 7.81 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "废液排岸", name: "废液排岸", role: "process", approximate: false, sha256: "f2ca4a0146cf792700bb17f372df8f10d2c3eca3e2358926930a1d93e25dd26a", sourceName: "废液排岸.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "惰化流程", name: "惰化流程", role: "pre-inerting", approximate: false, sha256: "6b19d528e284e1f14d4b8329600a81d4cafeca9de2dea337834067283d65c60f", sourceName: "惰化流程.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "排岸回收", name: "排岸回收", role: "process", approximate: false, sha256: "061f81a550dc0d2fa18de3f2ba3198d55c8b9545bd7ef81afc3756c80a3a539f", sourceName: "排岸回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "整备间回收", name: "整备间回收", role: "process", approximate: false, sha256: "272b2fef17ecec04a272146073907372d5ec8a5c36cc438df35bb924a93602fe", sourceName: "整备间回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 1.680000000000001 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 53.25000000000005 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "热水", name: "热水", role: "process", approximate: false, sha256: "f30454816d999e94b32cee1214def73be2efdc3439169e137ef70a64f59ec8b2", sourceName: "热水.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 45.48999999999996 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "燃料舱回收", name: "燃料舱回收", role: "process", approximate: false, sha256: "0f4d57f751ca1faabfed440c0b4523a7f981a91a6351bcf3cd67d3aefadc18f5", sourceName: "燃料舱回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 1.680000000000001 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 32.660000000000025 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "甲醇供应1", name: "甲醇供应1", role: "process", approximate: false, sha256: "4068791031fe1db18764814ecb19821c734bea8185c55e35d5f12f4bf0d7453d", sourceName: "甲醇供应1.json", processId: "supply-main", branch: "P101", data: { "Zeros": [{ "Name": "N2SealPipeForE02", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "B11", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "SystemOperateIsPowerOn": true, "HasContent": false } }, { "Name": "FanForPit2ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1008", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit2AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "N2SealPipeForE01", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1004", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "SystemOperateValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1004", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "M1005", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit7ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 32, "MaxCapacity": 40, "Percentage": 0.8 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": true, "SystemOperateIsPowerOn": true, "HasContent": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": { "Power": 882 }, "Booleans": { "IsStart": false, "SystemOperateIsStart": false, "HasFuel": true, "CanEnd": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "A1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit7AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1303", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1006", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1712", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1304", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": { "Power": 882 }, "Booleans": { "IsStart": false, "SystemOperateIsStart": false, "HasFuel": true, "CanEnd": true } }, { "Name": "FanForPit1ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit1AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "NC1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1608", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "甲醇供应2", name: "甲醇供应2", role: "process", approximate: false, sha256: "c1e8300eeeb5494af3d281867148a2a445088d719070d2c63ba10606f8510b7d", sourceName: "甲醇供应2.json", processId: "supply-main", branch: "P102", data: { "Zeros": [{ "Name": "N2SealPipeForE02", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "B11", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "SystemOperateIsPowerOn": true, "HasContent": false } }, { "Name": "FanForPit2ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1008", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit2AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "N2SealPipeForE01", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1004", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1004", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "M1005", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit7ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 32, "MaxCapacity": 40, "Percentage": 0.8 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": { "Power": 882 }, "Booleans": { "IsStart": false, "SystemOperateIsStart": true, "HasFuel": true, "CanEnd": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "A1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit7AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1303", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "SystemOperateIsPowerOn": false, "HasContent": false } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1006", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "RG003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1712", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": true, "SystemOperateIsPowerOn": true, "HasContent": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1304", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": { "Power": 882 }, "Booleans": { "IsStart": false, "SystemOperateIsStart": true, "HasFuel": true, "CanEnd": true } }, { "Name": "FanForPit1ABackup", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": false, "SystemOperateIsStart": false, "IsError": false, "IsWorking": false, "CanEnd": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "FanForPit1AMaster", "Doubles": {}, "Booleans": { "IsPowered": true, "IsStart": true, "SystemOperateIsStart": true, "IsError": false, "IsWorking": true, "CanEnd": true } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "NC1101", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100, "SystemOperateValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1608", "Doubles": { "ValveDegree": 0, "SystemOperateValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "积液盘回收", name: "积液盘回收", role: "process", approximate: false, sha256: "bcb96196411e2a78ebc3b0edf463b38d1c6742168ba89b50bb4a07e8e2de447a", sourceName: "积液盘回收.json", data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1503", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 48.280000000000044 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } }),
  Object.freeze({ id: "备机.json", name: "备机", role: "process", approximate: false, sha256: "ffb1f03f7347a427175318e9db6fb5174e1fba1d35cbb86b6c3dba821eb1aaa1", sourceName: "负载均衡.json", processId: "supply-aux", legacyMapping: { "name": "负载均衡", "source": "load-balance/负载均衡.json" }, data: { "Zeros": [{ "Name": "V1608", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1206", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1001", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1102", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1442", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "P401", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "H1241", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1406", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1412", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1203", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1203", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P202", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1503", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1232", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1202", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1421", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1403", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1403", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1202", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "A1701", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1208", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1701", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1601", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1601", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine02", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "V1205", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1606", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1003", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1210", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1432", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1301", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1231", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T101", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 1.680000000000001 }, "Booleans": { "CanMethanolSupply": true, "CanEnd": true } }, { "Name": "C1201", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P101", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "M1201", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1402", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1402", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1201", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1423", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1411", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "Engine01", "Doubles": {}, "Booleans": { "IsStart": false, "HasFuel": false, "CanEnd": true } }, { "Name": "P402", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "H1710", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "C1702", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1605", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1702", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1002", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "P201", "Doubles": {}, "Booleans": { "IsPowerOn": false, "HasContent": false } }, { "Name": "V1604", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C01", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1703", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1230", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1405", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1207", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1243", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1422", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1609", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1404", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1404", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1207", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1242", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "M1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1501", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1302", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "C1401", "Doubles": { "ValveDegree": 75 }, "Booleans": { "IsEnable": true } }, { "Name": "V1212", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1401", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1401", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "H1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1502", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "H1711", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "D1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "T102", "Doubles": { "CurrentCapacity": 0, "MaxCapacity": 100, "Percentage": 0 }, "Booleans": { "CanMethanolSupply": false, "CanEnd": true } }, { "Name": "P102", "Doubles": {}, "Booleans": { "IsPowerOn": true, "HasContent": true } }, { "Name": "V1603", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1602", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1602", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "D1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "M1101", "Doubles": { "ValveDegree": 100 }, "Booleans": { "IsEnable": true } }, { "Name": "V1101", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }, { "Name": "V1214", "Doubles": { "ValveDegree": 0 }, "Booleans": { "IsEnable": true } }] } })
]);
function importOperatingCondition(input, options) {
  const records = input?.Zeros;
  if (!Array.isArray(records)) throw Error("Invalid condition: Zeros must be an array");
  const devices = {}, valveDegrees = {}, sensors = {}, diagnostics = [];
  const seen = /* @__PURE__ */ new Set();
  for (const raw of records) {
    if (!raw || typeof raw.Name !== "string" || !raw.Name) {
      diagnostics.push({ code: "missing-name", detail: "记录缺少 Name" });
      continue;
    }
    const name = raw.Name;
    if (seen.has(name)) {
      diagnostics.push({ code: "duplicate-name", name, detail: "同名记录重复，不能静默覆盖" });
      continue;
    }
    seen.add(name);
    const d = raw.Doubles ?? {}, b = raw.Booleans ?? {};
    if (typeof d.SystemOperateValue === "number" && Number.isFinite(d.SystemOperateValue)) {
      const oxygen = /^Do(101|201|202|203)$/.test(name);
      const unit = oxygen ? options.oxygenUnits?.[name] ?? "unknown" : "unknown";
      const normalizedPercent = oxygen ? unit === "fraction" ? d.SystemOperateValue * 100 : unit === "percent" ? d.SystemOperateValue : null : null;
      sensors[name] = { rawValue: d.SystemOperateValue, rawUnit: "unknown", normalizedPercent, unit };
      if (oxygen && unit === "unknown") diagnostics.push({ code: "unknown-oxygen-unit", name, detail: "原始氧浓度单位未确认；配置 fraction 或 percent 后才可归一化" });
      continue;
    }
    if (!options.equipmentIds.has(name)) diagnostics.push({ code: "unmapped-device", name, detail: "core equipment catalog missing this id" });
    const a = d.ValveDegree, c = d.SystemOperateValveDegree;
    if (typeof a === "number" && typeof c === "number" && a !== c) {
      diagnostics.push({ code: "conflicting-valve-degree", name, detail: "ValveDegree 与 SystemOperateValveDegree 不一致" });
      continue;
    }
    const degree = typeof c === "number" ? c : a;
    if (typeof degree === "number" && Number.isFinite(degree) && degree >= 0 && degree <= 100) {
      valveDegrees[name] = degree;
      devices[name] = degree > 0;
      continue;
    }
    const candidates = [b.IsPowerOn, b.SystemOperateIsPowerOn, b.IsStart, b.SystemOperateIsStart].filter((v) => typeof v === "boolean");
    if (candidates.length && candidates.some((x) => x !== candidates[0])) {
      diagnostics.push({ code: "conflicting-device-state", name, detail: "设备运行字段互相冲突" });
      continue;
    }
    if (candidates.length) {
      devices[name] = candidates[0];
      continue;
    }
    diagnostics.push({ code: "missing-device-state", name, detail: "没有可确认的开关或开度字段" });
  }
  return { schemaVersion: 1, name: options.name, role: options.role, source: { file: options.file, sha256: options.sha256 }, devices, valveDegrees, sensors, diagnostics };
}
function inertingComplete(flowId, readings) {
  if (flowId !== "ship-inerting" && flowId !== "shore-inerting") throw Error("Not an inerting flow");
  const probe = flowId === "ship-inerting" ? "Do201" : "Do202";
  const v = readings[probe];
  const ref = readings.Do101;
  return { probe, value: typeof v === "number" && Number.isFinite(v) ? v : null, completed: typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 3, referenceDo101: typeof ref === "number" && Number.isFinite(ref) ? ref : null };
}
const inertingCompletion = inertingComplete;
function listOperatingConditions() {
  return BUILTIN_CONDITIONS.map(({ data, ...meta }) => meta);
}
function methanolSupplyBranches() {
  return Object.freeze([{ id: "supply-branch-1", source: "甲醇供应1.json", pump: "P101" }, { id: "supply-branch-2", source: "甲醇供应2.json", pump: "P102" }]);
}
const PROCESS_CONDITION_IDS = Object.freeze({ "recovery-waste": "废液回收", "supply-aux": "备机.json" });
function conditionForProcess(processId) {
  const id = PROCESS_CONDITION_IDS[processId];
  return id ? getOperatingCondition(id) : null;
}
const RECOVERY_TOPOLOGY_EVIDENCE = "WPF 废液回收.json contains device state only; it does not define pipe topology. Existing recovery topology is retained with separate evidence status.";
function getOperatingCondition(id) {
  return BUILTIN_CONDITIONS.find((x) => x.id === id) ?? null;
}
function applyCondition(state, processId, condition) {
  if (state.activeProcess) throw Error("Stop active process before applying a condition");
  const process2 = processes.find((x) => x.id === processId);
  if (!process2) throw Error(`Unknown process: ${processId}`);
  const diagnostics = [...condition.diagnostics];
  const required = new Set(process2.stages.flatMap((stage) => stage.equipment));
  for (const id of required) if (condition.devices[id] === void 0) diagnostics.push({ code: "missing-device-state", name: id, detail: `工况 ${condition.name} 未提供流程设备状态` });
  const preset = {};
  for (const [id, value] of Object.entries(condition.devices)) {
    if (!equipmentIds.has(id)) {
      diagnostics.push({ code: "unmapped-core-device", name: id, detail: "位号不在核心设备注册表，未应用" });
      continue;
    }
    preset[id] = value;
  }
  const next = dispatch(state, { type: "start", processId, statePolicy: "preset", preset });
  return { state: next, diagnostics: Object.freeze(diagnostics) };
}
export {
  ALARM_AFFECTS_COMPLETION,
  ALARM_PENALTY,
  ALARM_PENALTY_PROVISIONAL,
  ALARM_RULES,
  ALARM_RULESET_VERSION,
  ALARM_RUNTIME_VERSION,
  ALARM_TRIGGERS_AUTOMATIC_INTERLOCK,
  BUILTIN_CONDITIONS,
  DEFAULT_LIT101_CAPACITY_MM,
  FLOW_EDGES,
  LIT101_HIGH_ALARM_MM,
  LIT101_HIGH_HIGH_ALARM_MM,
  LIT101_RANGE_MM,
  PROCESS_CONDITION_IDS,
  RECOVERY_TOPOLOGY_EVIDENCE,
  WPF_AUTO_ACTIONS,
  WPF_SENSORS,
  acknowledgeAlarm,
  alarmRuleset,
  alarmsOf,
  applyCondition,
  applyEvent,
  applyRuntimeSnapshot,
  applySensors,
  assessmentByFlow,
  assessmentDefinitions,
  branchEdges,
  branchNodes,
  branchSegmentPairs,
  buildAlarmRules,
  buildPortTopology,
  conditionForProcess,
  createAlarmSession,
  createAlarmTracker,
  createScoringSession,
  deriveRuntime,
  dispatch,
  equipment,
  equipmentIds,
  feedAlarm,
  feedAlarms,
  flowEdgeRequirements,
  getOperatingCondition,
  hasCoreTopology,
  importOperatingCondition,
  inertingComplete,
  inertingCompletion,
  initialRuntime,
  isDeviceAllowedForProcess,
  listOperatingConditions,
  lit101AlarmLevel,
  methanolSupplyBranches,
  physicalEdgeId,
  physicalEdgeKey,
  processes,
  publishFlowEdges,
  publishSceneEdges,
  replay,
  replayAlarmEvents,
  replayAlarmInputs,
  resolveFlowEdge,
  resolveFlowEdges,
  resolvePortBinding,
  settleAlarm,
  settleSession,
  validateAssessmentDefinition
};
//# sourceMappingURL=revolution-core.mjs.map
