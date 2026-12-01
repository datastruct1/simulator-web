/**
 * Single entry point for embedding the Revolution core into a host UI (e.g. the FlowForge pilot).
 * The host must not re-implement topology or scoring; it only renders the values returned here.
 */
export { initialRuntime, dispatch, replay, isDeviceAllowedForProcess, equipmentIds } from './runtime';
export type { Runtime, Event, Command } from './runtime';
export { deriveRuntime } from './derivedRuntime';
export type { DerivedState } from './derivedRuntime';
export { createScoringSession, applyEvent, applySensors, applyRuntimeSnapshot, settleSession } from './assessment/session';
export type { ScoringSession, ScoringSettlement } from './assessment/session';
export { createAlarmTracker, feedAlarm, settleAlarm, lit101AlarmLevel, ALARM_PENALTY, ALARM_PENALTY_PROVISIONAL, LIT101_RANGE_MM, LIT101_HIGH_ALARM_MM, LIT101_HIGH_HIGH_ALARM_MM, ALARM_TRIGGERS_AUTOMATIC_INTERLOCK, ALARM_AFFECTS_COMPLETION } from './assessment/alarmPolicy';
export { assessmentByFlow, assessmentDefinitions, validateAssessmentDefinition } from './assessment/contract';
export type { AssessmentDefinition, AssessmentRule, AssessmentStage } from './assessment/contract';
export { processes } from './processes';
export { resolveFlowEdges, resolveFlowEdge, hasCoreTopology } from './edgeLookup';
export { branchNodes, branchEdges, branchSegmentPairs } from './auxiliaryBranches';
export { equipment } from './equipment';
export { resolvePortBinding, buildPortTopology } from './portGraph';
export type { PortBinding, PortBindingIssue, PortBindingResult, PortName, PortRoute } from './portGraph';
export { publishSceneEdges, publishFlowEdges } from './publish';
export type { FlowPublishResult, PublishEndpoint, PublishIssue, PublishPipeDraft, PublishResult, PublishedEdge } from './publish';
export { FLOW_EDGES, flowEdgeRequirements } from './flowEdges';
export type { FlowEdgeRequirement } from './flowEdges';
export { physicalEdgeId, physicalEdgeKey } from './edgeId';
export { ALARM_RULES, ALARM_RULESET_VERSION, DEFAULT_LIT101_CAPACITY_MM, WPF_AUTO_ACTIONS, WPF_SENSORS, alarmRuleset, buildAlarmRules } from './alarms';
export type { AlarmEvidence, AlarmLevel, AlarmMapping, AlarmRule, WpfAutoAction, WpfSensorDefinition } from './alarms';
export { ALARM_RUNTIME_VERSION, acknowledgeAlarm, alarmsOf, createAlarmSession, feedAlarms, replayAlarmEvents, replayAlarmInputs } from './alarms';
export type { AlarmEvent, AlarmEventType, AlarmInput, AlarmSession, AlarmSnapshotEntry, AlarmState, ActiveAlarm } from './alarms';
export { BUILTIN_CONDITIONS } from './builtinConditions';
export type { BuiltinCondition } from './builtinConditions';
export { applyCondition, conditionForProcess, getOperatingCondition, importOperatingCondition, inertingComplete, inertingCompletion, listOperatingConditions, methanolSupplyBranches, PROCESS_CONDITION_IDS, RECOVERY_TOPOLOGY_EVIDENCE } from './operatingConditions';
export type { ConditionDiagnostic, ConditionRole, OperatingCondition, OxygenUnit } from './operatingConditions';
