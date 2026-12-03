/** Flow definitions transcribed from docs/reference/流程.md; operation steps contain only controllable devices. */
export type Stage = Readonly<{ name: string; equipment: readonly string[]; evidence: 'handbook' | 'ppt-text'; order: 'group' | 'sequence'; parallelGroup?: string }>
export type Process = Readonly<{ id: string; name: string; medium: string; direction: string; stages: readonly Stage[]; completion: 'unconfirmed'; notes: readonly string[] }>
const group = (name: string, equipment: string[], order: Stage['order'] = 'group', parallelGroup?: string): Stage => Object.freeze({ name, equipment: Object.freeze(equipment), evidence: 'handbook', order, ...(parallelGroup ? { parallelGroup } : {}) })
const process = (p: Process): Process => Object.freeze({ ...p, stages: Object.freeze(p.stages), notes: Object.freeze(p.notes) })

/** Convert procedure stages into demo ticks. Parallel stages advance in lockstep and emit one tick per branch position. */
export function demoStepsForProcess(processOrId: Process | string): readonly Readonly<{ name: string; equipment: readonly string[] }>[] {
  const definition = typeof processOrId === 'string' ? processes.find(p => p.id === processOrId) : processOrId
  if (!definition) throw new Error(`Unknown process: ${processOrId}`)
  const result: { name: string; equipment: readonly string[] }[] = []
  for (let i = 0; i < definition.stages.length;) {
    const stage = definition.stages[i]!
    if (stage.parallelGroup) {
      const groupId = stage.parallelGroup
      let end = i + 1
      while (end < definition.stages.length && definition.stages[end]!.parallelGroup === groupId) end++
      const branches = definition.stages.slice(i, end)
      const tickCount = Math.max(...branches.map(branch => branch.equipment.length))
      for (let tick = 0; tick < tickCount; tick++) {
        result.push({ name: branches.map(branch => branch.name).join(' + '), equipment: branches.flatMap(branch => branch.equipment[tick] ? [branch.equipment[tick]!] : []) })
      }
      i = end
      continue
    }
    const ticks = stage.order === 'sequence' ? stage.equipment.map(id => [id]) : [stage.equipment]
    for (const equipment of ticks) result.push({ name: stage.name, equipment })
    i++
  }
  return Object.freeze(result.map(step => Object.freeze({ ...step, equipment: Object.freeze([...step.equipment]) })))
}

export const processes: readonly Process[] = Object.freeze([
  process({ id: 'ship-inerting', name: '船载惰化', medium: '氮气', direction: '氮气源头→甲醇储罐', stages: [group('船载惰化路径', ['V1701', 'C1701', 'V1702', 'H1710', 'H1242', 'H1243', 'V1609', 'D1604', 'M1602', 'V1602', 'M1102'], 'sequence')], completion: 'unconfirmed', notes: ['流程.docx 箭头顺序：氮气源头→V1701→C1701→V1702→H1710→H1242→H1243→PN03→V1609→D1604→M1602→V1602→M1102→甲醇储罐；H*、PN03为默认连通的管段/位置，不是操作步骤。'] }),
  process({ id: 'shore-inerting', name: '岸载惰化', medium: '氮气', direction: '加注站氮气→排至大气', stages: [group('共同路径', ['V1004', 'M1005'], 'sequence'), group('支路1', ['M1001', 'Rg001', 'V1603'], 'sequence', 'shore-inerting-branches'), group('支路2', ['M1002', 'Rg002', 'V1604'], 'sequence', 'shore-inerting-branches')], completion: 'unconfirmed', notes: ['共同路径V1004→M1005；之后两条支路同时启动：M1001→软管1(Rg001)→V1603、M1002→软管2(Rg002)→V1604→排至大气。'] }),
  process({ id: 'bunkering', name: '甲醇加注', medium: '甲醇', direction: '加注站→甲醇储罐；储罐→集中处理', stages: [group('甲醇进罐路径', ['V1002', 'M1004', 'M1003', 'M1002', 'Rg002', 'M1602', 'V1602', 'M1102'], 'sequence'), group('储罐氮气排放路径', ['M1101', 'V1601', 'M1601', 'Rg001', 'M1001', 'M1006', 'V1001'], 'sequence')], completion: 'unconfirmed', notes: ['甲醇：加注站→V1002→M1004→M1003→M1002→软管2(Rg002)→M1602→V1602→M1102→甲醇储罐。氮气：甲醇储罐→M1101→V1601→M1601→软管1(Rg001)→M1001→M1006→V1001→集中处理。储罐缓慢增加，95%高报警、98%高高报警切断。'] }),
  process({ id: 'bunkering-purge', name: '加注扫气', medium: '氮气', direction: '氮气源头→甲醇储罐→集中处理', stages: [group('加注扫气全路径', ['V1701', 'C1701', 'V1702', 'H1710', 'H1242', 'H1243', 'V1609', 'D1604', 'M1602', 'V1602', 'M1102', 'M1101', 'V1601', 'M1601', 'Rg001', 'M1001', 'M1006', 'V1001'], 'sequence')], completion: 'unconfirmed', notes: ['氮气源头→V1701→C1701→V1702→H1710→H1242→H1243→PN03→V1609→D1604→M1602→V1602→M1102→甲醇储罐→M1101→V1601→M1601→软管1(Rg001)→M1001→M1006→V1001→集中处理。'] }),
  process({ id: 'supply-aux', name: '甲醇供应备机', medium: '甲醇', direction: '甲醇储罐→备机循环', stages: [group('共同入口', ['V1102', 'M1201', 'FL100'], 'sequence'), group('泵支路1', ['V1201', 'P101', 'D1201'], 'sequence', 'supply-aux-branches'), group('泵支路2', ['V1202', 'P102', 'D1202'], 'sequence', 'supply-aux-branches'), group('汇合后共同路径', ['V1203', 'V1206', 'V1207', 'C1201'], 'sequence')], completion: 'unconfirmed', notes: ['共同路径V1102→M1201→FL100；泵支路1 V1201→P101→D1201、支路2 V1202→P102→D1202可同时启动；之后共同路径HE100→V1203→FL101→V1206→FQ101→V1207→C1201。管段/滤器/换热器/流量计默认连通。'] }),
  process({ id: 'supply-main', name: '甲醇供应主机', medium: '甲醇', direction: '甲醇储罐→Engine01与Engine02', stages: [group('共同入口', ['V1102', 'M1201'], 'sequence'), group('泵支路1', ['V1201', 'P101', 'D1201'], 'sequence', 'supply-main-pumps'), group('泵支路2', ['V1202', 'P102', 'D1202'], 'sequence', 'supply-main-pumps'), group('汇合后共同路径', ['V1203', 'V1206', 'V1207'], 'sequence'), group('主机支路1', ['V1231', 'M1301', 'Engine01'], 'sequence', 'supply-main-engines'), group('主机支路2', ['V1232', 'M1302', 'Engine02'], 'sequence', 'supply-main-engines')], completion: 'unconfirmed', notes: ['两条路径均由甲醇储罐→V1102→M1201→FL100分流；泵支路1 V1201→P101→D1201与支路2 V1202→P102→D1202演示时同时启动；汇合后V1203→FL101→V1206→FQ101→V1207，再分至V1231→M1301→Engine01与V1232→M1302→Engine02，两条主机支路同时启动。'] }),
  process({ id: 'supply-purge', name: '供应后扫气', medium: '氮气', direction: '氮气源头→甲醇储罐', stages: [group('共同氮气入口', ['V1701', 'C1701', 'V1702', 'H1710', 'H1242', 'H1243'], 'sequence'), group('Engine02支路', ['H1422', 'D1421', 'H1302'], 'sequence', 'supply-purge-branches'), group('Engine01支路', ['H1412', 'D1411', 'H1301'], 'sequence', 'supply-purge-branches')], completion: 'unconfirmed', notes: ['流程.docx：共同路径氮气源头→V1701→C1701→V1702→H1710→H1242→H1243；支路1→H1422→D1421→Engine02→H1302→甲醇储罐；支路2→H1412→D1411→Engine01→H1301→甲醇储罐。H管段按本流程操作链逐段门控。'] }),
  process({ id: 'recovery-waste', name: '废液回收', medium: '废液', direction: '污水井/积液盘→回收舱', stages: [group('来源路径', ['V1605', 'H1230', 'H1231', 'H1423'], 'sequence'), group('P201支路', ['V1501', 'P201', 'D1501'], 'sequence', 'recovery-waste-pumps'), group('P202支路', ['V1502', 'P202', 'D1502'], 'sequence', 'recovery-waste-pumps'), group('回收舱入口', ['H1503'], 'sequence')], completion: 'unconfirmed', notes: ['流程.docx：加注撬积液盘→V1605→B205；另隔离空舱污水井→H1423、燃料准备间污水井→H1231、积液盘→H1230汇入共同路径；并行支路V1501→P201→D1501与V1502→P202→D1502，汇入H1503后进回收舱。'] }),
  process({ id: 'shore-discharge', name: '废液排岸', medium: '废液', direction: '回收舱→B104排岸', stages: [group('P201排岸支路', ['H1501', 'V1501', 'P201', 'D1501'], 'sequence', 'shore-discharge-branches'), group('P202排岸支路', ['H1502', 'V1502', 'P202', 'D1502'], 'sequence', 'shore-discharge-branches'), group('排岸共同路径', ['V1608', 'Rg003'], 'sequence')], completion: 'unconfirmed', notes: ['回收舱→H1501→V1501→P201→D1501及回收舱→H1502→V1502→P202→D1502两支路同时启动并汇入共同路径；B101→V1608→软管3(Rg003)→B104排岸。H1501/H1502、B101/B104为管段/位置。'] }),
  process({ id: 'heating', name: '水乙二醇升温', medium: '水乙二醇', direction: '总共同路径运行；升温支路为热水', stages: [group('总共同路径', ['V1404', 'V1403', 'P401', 'V1401', 'V1402', 'C1401'], 'sequence'), group('升温泵支路', ['P402', 'H1403', 'H1404', 'H1405', 'H1406'], 'sequence')], completion: 'unconfirmed', notes: ['总共同路径T401→V1404→V1403→P401→V1401→HE101→V1402→C1401→HE100→V1403；介质为冷水。升温支路P402→HE101接左/右主机膨胀水箱；H1403/H1404进、H1405/H1406出，均为管段。'] }),
  process({ id: 'cooling', name: '水乙二醇降温', medium: '水乙二醇', direction: '总共同路径运行；冷却支路为冷却水', stages: [group('总共同路径', ['V1404', 'V1403', 'P401', 'V1401', 'V1402', 'C1401'], 'sequence'), group('降温支路', ['P402', 'H1401', 'H1402'], 'sequence')], completion: 'unconfirmed', notes: ['总共同路径介质为热水；冷却水→FL401→H1401→P401→HE101→H1402→船舶外舷。文档该支路无可操作阀门/泵/发动机步骤，按介质路径说明，不虚构操作设备。'] })
])
