export type PathStep =
  | Readonly<{ kind: 'device'; device: string }>
  | Readonly<{ kind: 'pipe'; pipe: string; forward: boolean; flow?: boolean }>

/** One process can run several parallel branches that share an upstream section. */
export type PathVariant = Readonly<{ medium: string; steps: readonly PathStep[] }>

export type ProcessPath = Readonly<{
  /** Drawing whose pipe ids the path was recorded on. */
  scene: string
  medium: string
  steps: readonly PathStep[]
  alternates?: readonly PathVariant[]
}>

const device = (id: string): PathStep => Object.freeze({ kind: 'device', device: id })
const pipe = (id: string, forward: boolean, flow = true): PathStep => Object.freeze({ kind: 'pipe', pipe: id, forward, ...(flow ? {} : { flow: false }) })
const path = (medium: string, steps: readonly PathStep[], alternates: readonly PathVariant[] = []): ProcessPath =>
  Object.freeze({ scene: 'overview', medium, steps: Object.freeze([...steps]), ...(alternates.length ? { alternates: Object.freeze(alternates.map(branch => Object.freeze({ medium: branch.medium, steps: Object.freeze([...branch.steps]) }))) } : {}) })
const variant = (medium: string, steps: readonly PathStep[]): PathVariant => Object.freeze({ medium, steps: Object.freeze([...steps]) })

const SUPPLY_MAIN = path(
  'methanol',
  [
    pipe('114', true), device('V1102'),
    pipe('115', true), device('M1201'),
    pipe('116', true), pipe('117', true), pipe('118', true),
    pipe('121', false), pipe('145', true), device('V1201'), device('P101'),
    pipe('146', true), device('D1201'),
    pipe('152', true), pipe('151', true), pipe('120', true), pipe('153', true),
    device('V1203'),
    pipe('154', true), pipe('150', true), pipe('155', true),
    device('V1206'), pipe('157', true), device('V1207'), pipe('156', true),
    pipe('128', true), pipe('127', true), pipe('132', true),
    device('V1231'), pipe('133', true), device('M1301'), pipe('134', true), pipe('135', true), pipe('181', true),
    pipe('139', false), pipe('126', false), pipe('141', true),
    device('V1232'), pipe('142', true), device('M1302'), pipe('143', true), pipe('144', true), pipe('176', true),
  ],
  [variant('methanol', [
    pipe('114', true), device('V1102'),
    pipe('115', true), device('M1201'),
    pipe('116', true), pipe('117', true), pipe('118', true),
    pipe('119', true), device('V1202'), device('P102'),
    pipe('147', true), device('D1202'),
    pipe('149', true), pipe('120', true), pipe('153', true),
    device('V1203'),
    pipe('154', true), pipe('150', true), pipe('155', true),
    device('V1206'), pipe('157', true), device('V1207'), pipe('156', true),
    pipe('128', true), pipe('127', true), pipe('132', true),
    device('V1231'), pipe('133', true), device('M1301'), pipe('134', true), pipe('135', true), pipe('181', true),
    pipe('139', false), pipe('126', false), pipe('141', true),
    device('V1232'), pipe('142', true), device('M1302'), pipe('143', true), pipe('144', true), pipe('176', true),
  ])],
)

const SUPPLY_AUX = path(
  'methanol',
  [
      pipe('114', true), device('V1102'),
      pipe('115', true), device('M1201'),
      pipe('116', true), pipe('117', true), device('FL100'),
      pipe('118', true),
      pipe('121', false), pipe('145', true), device('V1201'), device('P101'),
      pipe('146', true), device('D1201'),
      pipe('152', true), pipe('151', true), pipe('120', true), pipe('153', true),
      device('V1203'), pipe('154', true), pipe('150', true), pipe('155', true),
      device('V1206'), pipe('157', true), device('V1207'), pipe('156', true),
      pipe('128', true), pipe('127', true), pipe('139', false), pipe('140', false), pipe('124', false),
      device('C1201'), pipe('125', false), pipe('231', false), pipe('122', true), pipe('123', true),
  ],
  [variant('methanol', [
      pipe('114', true), device('V1102'),
      pipe('115', true), device('M1201'),
      pipe('116', true), pipe('117', true), device('FL100'),
      pipe('118', true),
      pipe('119', true), device('V1202'), device('P102'),
      pipe('147', true), device('D1202'),
      pipe('149', true), pipe('120', true), pipe('153', true),
      device('V1203'), pipe('154', true), pipe('150', true), pipe('155', true),
      device('V1206'), pipe('157', true), device('V1207'), pipe('156', true),
      pipe('128', true), pipe('127', true), pipe('139', false), pipe('140', false), pipe('124', false),
      device('C1201'), pipe('125', false), pipe('231', false), pipe('122', true), pipe('123', true), pipe('121', true),
  ])],
)
const SUPPLY_PURGE = path(
  'nitrogen',
  [
      pipe('23', false), pipe('41', false), device('V1701'), pipe('26', false),
      device('C1701'), pipe('27', false), device('V1702'), pipe('28', false),
      pipe('42', false), pipe('43', false), pipe('44', false), device('H1710'),
      pipe('33', false), pipe('34', true), device('H1242'), pipe('35', true),
      pipe('45', true), device('H1243'), pipe('40', true), pipe('191', true),
      pipe('228', true), pipe('182', true), pipe('230', true), pipe('229', true), pipe('205', true),
      pipe('227', false), device('H1422'), pipe('226', false), device('D1421'), pipe('144', true, false), pipe('143', true, false),
      pipe('225', false), pipe('224', true), pipe('176', true), pipe('177', true),
      pipe('178', false), pipe('179', false), device('H1302'), pipe('180', false),
      pipe('197', false), pipe('204', true), pipe('242', true), pipe('203', true),
      pipe('223', false), pipe('71', true),
  ],
  [variant('nitrogen', [
      pipe('23', false), pipe('41', false), device('V1701'), pipe('26', false),
      device('C1701'), pipe('27', false), device('V1702'), pipe('28', false),
      pipe('42', false), pipe('43', false), pipe('44', false), device('H1710'),
      pipe('33', false), pipe('34', true), device('H1242'), pipe('35', true),
      pipe('45', true), device('H1243'), pipe('40', true), pipe('191', true),
      pipe('228', true), pipe('182', true), pipe('222', false), device('H1412'), pipe('221', false),
      device('D1411'), pipe('135', true, false), pipe('134', true, false), pipe('220', true), pipe('181', true), pipe('183', false),
      pipe('184', false), device('H1301'), pipe('185', false), pipe('202', false),
      pipe('201', false), pipe('241', false), pipe('200', false), pipe('71', true),
  ])],
)

const RECOVERY_WASTE = path('methanol', [
    pipe('83', true), pipe('84', true), device('V1605'), pipe('107', false), pipe('106', false),
    pipe('108', false), pipe('110', true), device('H1230'), pipe('111', true), pipe('113', true),
    device('H1231'), pipe('112', true), pipe('95', true), device('H1423'), pipe('94', true),
    pipe('283', true), pipe('282', true), pipe('289', true), pipe('281', true), pipe('290', true),
    pipe('275', true), pipe('259', true), device('V1501'), pipe('266', true), device('P201'),
    pipe('263', true), device('D1501'), pipe('256', true), pipe('252', false), pipe('254', false),
    device('H1503'), pipe('251', false), pipe('250', true),
  ], [variant('methanol', [
    pipe('83', true), pipe('84', true), device('V1605'), pipe('107', false), pipe('106', false),
    pipe('108', false), pipe('110', true), device('H1230'), pipe('111', true), pipe('113', true),
    device('H1231'), pipe('112', true), pipe('95', true), device('H1423'), pipe('94', true),
    pipe('283', true), pipe('282', true), pipe('289', true), pipe('281', true), pipe('290', true),
    pipe('275', true), pipe('276', true), pipe('262', true), device('V1502'), pipe('264', true),
    device('P202'), pipe('265', true), device('D1502'), pipe('255', true), pipe('253', false),
    pipe('252', false), pipe('254', false), device('H1503'), pipe('251', false), pipe('250', true),
  ])])

const SHORE_DISCHARGE = path('methanol', [
    pipe('257', true), device('H1501'), pipe('260', true), pipe('259', true), device('V1501'),
    pipe('266', true), device('P201'), pipe('263', true), device('D1501'), pipe('256', true),
    pipe('277', true), pipe('81', true), device('V1608'), pipe('82', true), pipe('93', true),
    pipe('11', true),
  ], [variant('methanol', [
    pipe('258', true), device('H1502'), pipe('261', true), pipe('262', true), device('V1502'),
    pipe('264', true), device('P202'), pipe('265', true), device('D1502'), pipe('255', true),
    pipe('253', false), pipe('277', true), pipe('81', true), device('V1608'), pipe('82', true),
    pipe('93', true), pipe('11', true),
  ])])

const WATER_GLYCOL_COMMON = [
    pipe('355', true), device('V1404'), pipe('354', true), pipe('291', false), pipe('293', false),
    pipe('303', false), pipe('308', false), device('V1403'), pipe('309', false), device('P401'),
    pipe('310', false), pipe('311', false), pipe('312', false), device('V1401'), pipe('313', false),
    pipe('314', false), device('V1402'), pipe('315', false), pipe('307', false), device('C1401'),
    pipe('305', false), pipe('304', false), pipe('296', false), pipe('300', false), pipe('348', false),
    pipe('299', false), pipe('347', false), pipe('301', false), pipe('295', false), pipe('302', true),
    pipe('298', true), pipe('346', true), pipe('297', true), pipe('294', true), pipe('292', true),
]

const HEATING = path('cold-water', WATER_GLYCOL_COMMON, [variant('hot-water', [
    pipe('325', false), pipe('327', false), device('H1403'), device('H1404'), pipe('338', false),
    pipe('326', false), pipe('345', false), pipe('324', false), device('P402'), pipe('323', false),
    pipe('342', true), pipe('339', true), pipe('340', true), pipe('344', true), pipe('330', true),
    device('H1405'), device('H1406'), pipe('328', true), pipe('329', true),
])])

const COOLING = path('hot-water', WATER_GLYCOL_COMMON, [variant('cold-water', [
    pipe('319', true), pipe('320', true), device('H1401'), pipe('343', true), pipe('324', false),
    device('P402'), pipe('323', false), pipe('342', true), pipe('322', false), pipe('349', false),
    pipe('321', false), pipe('318', false), pipe('317', false), device('H1402'), pipe('316', false),
])])

export const PROCESS_PATHS: Readonly<Record<string, ProcessPath>> = Object.freeze({
  'supply-aux': SUPPLY_AUX,
  'supply-main': SUPPLY_MAIN,
  'supply-purge': SUPPLY_PURGE,
  'recovery-waste': RECOVERY_WASTE,
  'shore-discharge': SHORE_DISCHARGE,
  'heating': HEATING,
  'cooling': COOLING,
  'ship-inerting': path('nitrogen', [
    pipe('23', false), pipe('41', false), device('V1701'),
    pipe('26', false), device('C1701'),
    pipe('27', false), device('V1702'),
    pipe('28', false), pipe('42', false), pipe('43', false), pipe('44', false), device('H1710'),
    pipe('33', false), pipe('34', true), device('H1242'),
    pipe('35', true), pipe('45', true), device('H1243'),
    pipe('40', true), pipe('191', true), pipe('228', true), pipe('187', false), pipe('52', true), device('V1609'),
    pipe('53', true), pipe('62', true), pipe('63', true), device('D1604'),
    pipe('89', true), pipe('65', true), pipe('64', true), pipe('58', false), pipe('60', false),
    device('M1602'), pipe('66', false),
    device('V1602'), pipe('61', false), pipe('69', true),
    device('M1102'), pipe('70', true), pipe('71', true),
  ]),
  'shore-inerting': path(
    'nitrogen',
    [
      pipe('12', false), device('V1004'),
      pipe('13', false), device('M1005'),
      pipe('14', false), pipe('15', false), pipe('21', true), pipe('4', false),
      device('M1001'),
      pipe('20', false), pipe('91', false), pipe('54', false), pipe('90', true), pipe('73', false),
      device('V1603'),
      pipe('74', false), pipe('75', true),
    ],
    [variant('nitrogen', [
      pipe('12', false), device('V1004'),
      pipe('13', false), device('M1005'),
      pipe('14', false), pipe('15', false), pipe('21', true), pipe('4', false),
      device('M1002'),
      pipe('16', true), pipe('17', true), pipe('19', true), pipe('9', false),
      pipe('10', false), pipe('92', false), pipe('59', false), pipe('58', false), pipe('79', false), pipe('80', false),
      device('V1604'),
      pipe('77', false), pipe('76', false), pipe('78', false),
    ])],
  ),
  'bunkering': path(
    'methanol',
    [
      pipe('5', false), device('V1002'),
      pipe('6', false), device('M1004'),
      pipe('7', false), device('M1003'),
      pipe('8', false), pipe('9', false), device('M1002'),
      pipe('10', false), pipe('92', false), pipe('59', false), pipe('58', false), pipe('60', false),
      device('M1602'), pipe('66', false),
      device('V1602'), pipe('61', false), pipe('69', true),
      device('M1102'), pipe('70', true), pipe('71', true),
    ],
    [variant('nitrogen', [
      pipe('5', false), device('V1002'),
      pipe('6', false), device('M1004'),
      pipe('7', false), device('M1003'),
      pipe('8', false), pipe('9', false), device('M1002'),
      pipe('10', false), pipe('92', false), pipe('59', false), pipe('58', false), pipe('60', false),
      device('M1602'), pipe('66', false),
      device('V1602'), pipe('61', false), pipe('69', true),
      device('M1102'),
      pipe('68', false), device('M1101'),
      pipe('67', false), pipe('57', true), device('V1601'),
      pipe('56', true), device('M1601'),
      pipe('55', true), pipe('72', true), pipe('54', true), pipe('91', true), pipe('20', true),
      device('M1001'), pipe('4', true), pipe('3', true),
      device('M1006'), pipe('2', true), device('V1001'), pipe('1', true),
    ])],
  ),
  'bunkering-purge': path('nitrogen', [
    pipe('23', false), pipe('41', false), device('V1701'),
    pipe('26', false), device('C1701'),
    pipe('27', false), device('V1702'),
    pipe('28', false), pipe('42', false), pipe('43', false), pipe('44', false), device('H1710'),
    pipe('33', false), pipe('34', true), device('H1242'),
    pipe('35', true), pipe('45', true), device('H1243'),
    pipe('40', true), pipe('191', true), pipe('228', true), pipe('187', true), pipe('52', true), device('V1609'),
    pipe('53', true), pipe('62', true), pipe('63', true), device('D1604'),
    pipe('89', true), pipe('65', true), pipe('64', true), pipe('58', false), pipe('60', false),
    device('M1602'), pipe('66', false),
    device('V1602'), pipe('61', false), pipe('69', true),
    device('M1102'), pipe('70', true), pipe('71', true), pipe('68', false), device('M1101'),
    pipe('67', false), pipe('57', true), device('V1601'),
    pipe('56', true), device('M1601'),
    pipe('55', true), pipe('72', true), pipe('54', true), pipe('91', true), pipe('20', true),
    device('M1001'), pipe('4', true), pipe('3', true),
    device('M1006'), pipe('2', true), device('V1001'), pipe('1', true),
  ]),
})

export function processPath(processId: string): ProcessPath | undefined {
  return PROCESS_PATHS[processId]
}

/** All parallel branches of a process, in declaration order. */
export function pathVariants(path: ProcessPath): readonly PathVariant[] {
  return [Object.freeze({ medium: path.medium, steps: path.steps }), ...(path.alternates ?? [])]
}

export function isOperatedDevice(tag: string): boolean {
  return /^(V|M|C)\d+/i.test(tag) || /^P\d+$/i.test(tag) || /^Engine\d+$/i.test(tag) || /^Rg\d+$/i.test(tag)
}

export function pathPipes(path: ProcessPath): readonly Readonly<{ pipe: string; forward: boolean }>[] {
  const seen = new Map<string, boolean>()
  for (const variant of pathVariants(path)) for (const step of variant.steps) if (step.kind === 'pipe' && !seen.has(step.pipe)) seen.set(step.pipe, step.forward)
  return [...seen].map(([pipe, forward]) => Object.freeze({ pipe, forward }))
}

export function pathDevices(path: ProcessPath): readonly string[] {
  return [...new Set(pathVariants(path).flatMap(variant => variant.steps.filter((step): step is Extract<PathStep, { kind: 'device' }> => step.kind === 'device').map(step => step.device)))]
}
