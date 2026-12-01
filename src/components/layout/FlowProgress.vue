<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UiIcon from '../common/UiIcon.vue'
import { useSimulator } from '../../state/simulator'
import { revolutionSession } from '../../integrations/revolution/session'

const { state, currentFlow, stopFlow } = useSimulator()
const collapsed = ref(false)
const frame = computed(() => revolutionSession.derived?.stages)
watch(() => state.flowId, () => { collapsed.value = false })
</script>

<template>
  <aside v-if="state.flowId && currentFlow && state.workspaces.activeAssessment?.mode !== 'exam'" class="flow-progress" :class="{ collapsed }" aria-label="流程状态">
    <header @click="collapsed = !collapsed"><UiIcon name="Workflow" :size="16"/><strong>{{ currentFlow.name }} · {{ state.autoDemo ? '演示（不计分）' : state.workspaces.activeAssessment?.kind === 'operation' ? '考核' : '手动' }}</strong><UiIcon :name="collapsed ? 'ChevronUp' : 'ChevronDown'" :size="15"/></header>
    <template v-if="!collapsed">
      <div class="progress-content">
        <div class="progress-top">{{ !frame ? '已停止' : state.paused ? '已暂停' : '正在运行' }}<strong v-if="frame">完成判据未确认</strong></div>
        <p v-if="state.autoDemo && state.demoStepName" data-testid="demo-step">已演示：{{ state.demoStepName }}</p>
        <p v-if="state.autoDemo && state.paused && state.demoPauseByDevice" role="status" data-testid="demo-manual-pause">已手动操作 {{ state.demoPauseByDevice }}，自动推进已暂停。</p>
        <div v-if="frame" class="step-preview"><div v-for="(stage, index) in frame.stages" :key="index" :class="{done: stage.ready}"><i/><span>{{ stage.name }} · {{ stage.ready ? '条件已满足' : '条件未满足' }}</span></div></div>
      </div>
      <footer>
        <button v-if="frame" class="btn btn-sm" data-testid="demo-pause-resume" @click="state.paused = !state.paused; state.demoPauseByDevice = ''">{{ state.paused ? '继续' : '暂停' }}</button>
        <button class="btn btn-sm" @click="stopFlow(); state.flowId = ''">{{ frame ? '停止' : '收起' }}</button>
      </footer>
    </template>
  </aside>
</template>

<style scoped>.flow-progress{position:absolute;right:16px;bottom:14px;width:310px;background:#f7fbfff5;backdrop-filter:blur(5px);border:1px solid #8daed0;border-radius:8px;box-shadow:0 6px 25px #17437326;z-index:30;overflow:hidden}.flow-progress header{padding:10px 12px;display:flex;align-items:center;gap:8px;background:#e2effd;border-bottom:1px solid #bed4e9;color:#2a5b89;cursor:pointer}.flow-progress header strong{font-size:12px;flex:1;font-weight:600}.flow-mode{font-size:9px;padding:2px 5px;border:1px solid #a7c4e1;border-radius:3px;color:#698eae}.progress-content{padding:13px 14px 8px}.progress-top{display:flex;justify-content:space-between;font-size:10px;color:#718ca5}.progress-top strong{font-size:11px;color:#00549f}.progress-track{height:4px;margin:8px 0 13px;background:#dbe7f3;border-radius:5px;overflow:hidden}.progress-track i{display:block;background:#258bd2;height:100%;transition:width .2s}.current-step>span{font-size:9px;color:#8b9eb1}.current-step>strong{display:block;font-size:13px;color:#21486c;margin:4px 0}.current-step>p{font-size:10px;line-height:1.6;color:#68849e;margin:0 0 12px}.step-preview{border-top:1px dashed #c4d8eb;padding-top:7px}.step-preview>div{display:flex;align-items:center;gap:8px;padding:5px 0;font-size:10px;color:#8398ac}.step-preview i{width:5px;height:5px;border-radius:50%;background:#afc2d5}.step-preview .done{color:#329275}.step-preview .done i{background:#329275}.step-preview .active{color:#0060ad;font-weight:600}.step-preview .active i{background:#1688d7;box-shadow:0 0 0 3px #1688d71a}.flow-progress footer{display:flex;gap:7px;justify-content:flex-end;padding:10px 12px;border-top:1px solid #d4e2ef;background:#f1f6fc}.collapsed{width:260px}.collapsed header{border-bottom:0}
@media(max-width:720px){.flow-progress{width:260px;right:8px;bottom:8px}.step-preview{display:none}}
</style>
