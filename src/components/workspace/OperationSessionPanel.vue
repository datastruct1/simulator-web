<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { workflows } from '../../data/catalog'
import type { ReturnPage } from '../../data/workspace'
import { useWorkspace } from '../../state/workspace'
import { useSimulator } from '../../state/simulator'
import { formatDate, formatDuration } from './lib/domain'
import BaseModal from '../common/BaseModal.vue'
import UiIcon from '../common/UiIcon.vue'

const props = withDefaults(defineProps<{ returnPage?: ReturnPage }>(), { returnPage: 'student' })
const workspace = useWorkspace(), simulator = useSimulator()
const session = computed(() => workspace.data.activeOperation?.returnPage === props.returnPage ? workspace.data.activeOperation : null)
const pending = computed(() => workspace.data.pendingLaunch?.returnPage === props.returnPage ? workspace.data.pendingLaunch : null)
const launch = computed(() => session.value || pending.value)
const flow = computed(() => workflows.find(item => item.id === launch.value?.flowId))
const settlement = computed(() => workspace.operationSettlement(session.value))
const canShowPractice = computed(() => session.value?.mode === 'practice' && session.value.scoreVisible)
const progress = computed(() => canShowPractice.value ? workspace.operationProgress(session.value) : null)
const details = computed(() => canShowPractice.value && session.value ? workspace.scoreDetails(session.value) : [])
const elapsed = computed(() => session.value ? Math.max(0, (workspace.now.value - session.value.startedAt) / 1000) : 0)
const remaining = computed(() => session.value?.deadlineAt != null ? Math.max(0, Math.ceil((session.value.deadlineAt - workspace.now.value) / 1000)) : null)
const pendingTask = computed(() => workspace.data.tasks.find(task => task.id === pending.value?.taskId))
const pendingUnavailable = computed(() => !session.value && !!pendingTask.value && (workspace.now.value < Date.parse(pendingTask.value.startAt) || workspace.now.value >= Date.parse(pendingTask.value.endAt)))
const needsSafety = computed(() => !!(flow.value?.requiresSafety || launch.value?.scene?.requiresSafety) && !simulator.state.safetyComplete)
const confirmation = ref<{ action: 'submit' | 'cancel'; sessionId: string } | null>(null)
function expired() {
  if (session.value?.deadlineAt != null && Date.now() >= session.value.deadlineAt) { workspace.submitOperation('timeout'); return true }
  return false
}
function resume() {
  if (expired() || pendingUnavailable.value) return
  if (session.value) workspace.resumeOperation()
  else workspace.resumePendingOperation()
}
function ask(action: 'submit' | 'cancel') {
  if (!launch.value || expired() || (action === 'submit' && !session.value)) return
  confirmation.value = { action, sessionId: launch.value.id }
}
function confirm() {
  if (!confirmation.value || launch.value?.id !== confirmation.value.sessionId) { confirmation.value = null; return }
  if (!expired()) {
    if (confirmation.value.action === 'submit' && session.value) workspace.submitOperation()
    else workspace.cancelAssessment()
  }
  confirmation.value = null
}
</script>

<template>
  <section v-if="launch" class="ws-panel operation-session" :data-testid="session ? 'operation-session' : 'operation-pending'" aria-label="当前手动操作会话">
    <header class="ws-panel-header"><div><h2><UiIcon name="Workflow" :size="20" /> {{ session ? '当前手动操作会话' : '待开始操作 / 安全检查' }}</h2><p class="ws-subtext identity">{{ launch.studentName }} · {{ launch.studentNo }} · {{ launch.mode === 'exam' ? '操作考评' : '操作练习' }}</p></div><span class="badge" :class="session?.finished ? 'badge-success' : 'badge-warning'">{{ !session ? '尚未开始计时' : session.finished ? '已达到结束条件，待交卷' : !session.runReady ? '待恢复工艺' : '会话进行中' }}</span></header>
    <div class="ws-panel-body ws-stack">
      <div class="ws-title-line"><h3>{{ launch.title }}</h3><span class="badge badge-muted" data-testid="operation-definition-kind">核心评分</span></div>
      <div v-if="!session" class="ws-note" role="status">已保留本次选择，尚未建立作答会话。{{ needsSafety ? '请先完成加注作业前安全检查，检查通过后点击继续训练。' : '点击继续训练，载入本地初始工况后才开始计时。' }}任务截止时间仍然有效。</div>
      <div v-else-if="!session.runReady" class="ws-note warning" role="status" data-testid="operation-recovery-note">已恢复原会话用时及已记录得分点，但不保证完整设备快照恢复。需要点击“重新初始化工艺 / 继续操作”载入初始工况，考评计时不会重置，已记录的手动操作与分数记录保留。</div>
      <div v-if="pendingUnavailable" class="ws-note danger" role="status">关联任务不在可开始时间范围内，不能继续启动。请取消本次选择并返回任务列表查看时间安排。</div>
      <div v-if="session && simulator.state.paused" class="ws-note warning" role="status">仿真画面当前已暂停，但本次考评的真实时钟不会暂停。</div>
      <div v-if="session?.autoDemoDetected" class="ws-note warning" role="status">本次曾检测到自动演示；自动推进不计入手动考核。最终以保存的手动操作与本地规则评估结果为准。</div>
      <div class="ws-details">
        <div class="ws-detail-item"><span>关联工艺</span><strong>{{ flow?.name || launch.flowId }}</strong></div>
        <div class="ws-detail-item"><span>考核定义</span><strong data-testid="operation-stage-summary">{{ canShowPractice ? settlement?.definitionId ?? '未评估' : '交卷后查看' }}</strong></div>
        <div class="ws-detail-item"><span>{{ remaining == null ? session ? '真实操作用时' : '开始时机' : '真实剩余时间' }}</span><strong v-if="!session">安全检查 / 初始工况就绪后开始</strong><div v-else class="ws-time" :class="{ warning: remaining != null && remaining <= 300 }" role="timer" aria-live="off" aria-label="操作会话真实时钟" data-testid="operation-timer">{{ formatDuration(remaining == null ? elapsed : remaining) }}</div></div>
        <div class="ws-detail-item"><span>{{ session ? '开始 / 截止时间' : '设置的考评时限' }}</span><strong v-if="session">{{ formatDate(session.startedAt) }}<br />{{ session.deadlineAt != null ? formatDate(session.deadlineAt) : '自由练习无倒计时' }}</strong><strong v-else>{{ launch.durationMinutes }} 分钟{{ launch.mode === 'practice' ? '（自由练习仅累计真实用时）' : '' }}<span v-if="pendingTask"><br />任务截止：{{ formatDate(pendingTask.endAt) }}</span></strong></div>
        <div v-if="session" class="ws-detail-item"><span>本次实际手动操作记录</span><strong>{{ session.recordedOps.length }} 次设备打开 / 关闭记录</strong></div>
        <div class="ws-detail-item"><span>成绩可见性</span><strong>{{ launch.scoreVisible ? '交卷后可查看成绩与详细评分' : '教师设置为暂不可见（不显示分数或评分详情）' }}</strong></div>
      </div>
      <div class="ws-note">按工艺画面手动操作设备，完成后返回此工作台交卷。切换页面、重新载入工艺或改变仿真速度不重置真实计时；仅点击“结束本次”会丢弃尚未提交的成绩。</div>
      <div class="ws-inline session-actions"><button type="button" class="btn btn-primary" :disabled="pendingUnavailable" data-testid="operation-return-flow" @click="resume"><UiIcon :name="needsSafety ? 'ShieldCheck' : 'ExternalLink'" :size="16" />{{ needsSafety ? '前往 / 完成安全检查' : !session ? '继续训练' : !session.runReady ? '重新初始化工艺 / 继续操作' : '返回工艺 / 继续操作' }}</button><button v-if="session" type="button" class="btn btn-primary" data-testid="operation-submit" @click="ask('submit')"><UiIcon name="Send" :size="16" />{{ session.mode === 'exam' ? '交卷 / 提交操作考评' : '提交操作练习' }}</button><span class="spacer" /><button type="button" class="btn btn-danger" data-testid="operation-end" @click="ask('cancel')">{{ session ? '结束本次，不保存成绩' : '取消本次选择' }}</button></div>
      <template v-if="canShowPractice && session">
        <div v-if="progress != null" class="ws-small-stack"><div class="ws-inline"><strong>已记录总分比例</strong><span class="spacer" /><span class="badge" data-testid="operation-score-progress">{{ progress }}%</span></div><progress class="ws-progress" :value="progress" max="100" aria-label="本次练习实际记录得分比例" /><small class="ws-subtext">练习过程中的得分记录，最终成绩以交卷结果为准。</small></div>
        <div class="ws-stack">
          <p v-if="progress == null">未评估：暂无可用的核心评分记录。</p>
          <div v-for="detail in details" :key="detail.id" class="ws-condition-box">{{ detail.title }} · {{ detail.deviceId }} · {{ detail.score }} / {{ detail.maxScore }}</div>
        </div>
      </template>
      <div v-else-if="session" class="ws-note"><UiIcon name="LockKeyhole" :size="15" />{{ !session.scoreVisible ? '本次成绩暂不可见，不展示过程评分、得分比例或得分点详情。' : '考评交卷前不展示过程评分；完成后可在结果和历史成绩查看实际详细评分。' }}</div>
    </div>
    <BaseModal v-if="confirmation && confirmation.sessionId === launch.id" :title="confirmation.action === 'submit' ? '确认提交操作成绩' : session ? '结束本次操作练习 / 考评' : '取消待开始操作'" :width="550" :close-on-backdrop="false" @close="confirmation = null">
      <div class="ws-modal-content ws-stack" :data-testid="confirmation.action === 'submit' ? 'operation-submit-confirmation' : 'operation-end-confirmation'">
        <template v-if="confirmation.action === 'submit' && session"><p>{{ session.title }} · 本次已用时 {{ formatDuration(elapsed) }}，记录 {{ session.recordedOps.length }} 次手动设备操作。</p><p v-if="remaining != null">剩余时间 {{ formatDuration(remaining) }}；确认期间继续计时。</p><div class="ws-note warning">确定交卷吗？系统将按已记录的手动操作由核心评分，未完成项不自动补分，提交后不能继续修改本次成绩。{{ launch.scoreVisible ? '结果保存在本地历史记录。' : '教师设置成绩暂不可见，不显示实际分数及评分详情。' }}</div></template>
        <template v-else><div class="ws-note danger">{{ session ? '结束后未提交的本次操作不生成成绩，工艺流程将停止。' : '取消后不会启动计时或生成成绩，已填写的安全检查不会作为本次成绩提交。' }}历史成绩不受影响。</div><p v-if="session">如需保存本次操作考核成绩，请选择继续操作并交卷。</p></template>
      </div>
      <template #footer><button type="button" class="btn" @click="confirmation = null">{{ session ? '继续操作' : '返回' }}</button><button type="button" class="btn" :class="confirmation.action === 'submit' ? 'btn-primary' : 'btn-danger'" :data-testid="confirmation.action === 'submit' ? 'operation-confirm-submit' : 'operation-confirm-end'" @click="confirm">{{ confirmation.action === 'submit' ? '确认交卷' : session ? '确定结束，不保存成绩' : '取消选择' }}</button></template>
    </BaseModal>
  </section>
  <div v-else class="empty-state" data-testid="operation-no-session"><UiIcon name="Workflow" :size="46" class="ws-empty-icon" /><p>当前没有属于此工作台的操作会话。</p></div>
</template>

<style scoped>
.operation-session h2{font-size:18px;display:flex;gap:8px;align-items:center}.operation-session h3{font-size:17px;margin:0}.identity{margin:8px 0 0}.operation-session .ws-title-line{margin-bottom:0}.operation-session .ws-note{margin:0}.ws-condition-box p{margin:7px 0;white-space:pre-wrap}.event-group{border-top:1px solid #d6e5f1;padding-top:9px;margin-top:9px}.ws-modal-content p{margin:0;line-height:1.9}.ws-source{margin:0}.session-actions{padding:5px 0}.ws-detail-item small{display:block}.operation-session .ws-time{font-size:28px}
.stage-rule-table{margin-top:12px}.stage-rule-table td:nth-child(2),.stage-rule-table td:nth-child(3){min-width:180px}.rule-device{display:block;margin-top:5px}
</style>
