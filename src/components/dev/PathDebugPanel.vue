<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { clearDebug, debugOutput, flipPipePick, focusUnmapped, pathDebug, setDirection, setMode, toggleDebug, undoPick } from '../../dev/pathDebug'

const output = ref('')
const copied = ref(false)
const listEl = ref<HTMLOListElement>()
const devices = computed(() => pathDebug.picks.filter(pick => pick.kind === 'device'))
const pipes = computed(() => pathDebug.picks.filter(pick => pick.kind === 'pipe'))
watch(() => pathDebug.picks.length + pathDebug.mapPairs.length, async () => { await nextTick(); const el = listEl.value; if (el) el.scrollTop = el.scrollHeight })

function generate() { output.value = debugOutput() }
async function copy() {
  if (!output.value) generate()
  try {
    await navigator.clipboard.writeText(output.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1500)
  } catch { copied.value = false }
}

const STORAGE_POS = 'simulator_web.pathDebug.pos.v1'
function readPos(): { x: number; y: number } | null {
  try { const raw = localStorage.getItem(STORAGE_POS); return raw ? JSON.parse(raw) : null } catch { return null }
}
const pos = ref<{ x: number; y: number }>(readPos() ?? { x: Math.max(12, window.innerWidth - 404), y: 12 })
let drag: { dx: number; dy: number } | null = null
function startDrag(event: PointerEvent) {
  drag = { dx: event.clientX - pos.value.x, dy: event.clientY - pos.value.y }
  window.addEventListener('pointermove', onDrag)
  window.addEventListener('pointerup', endDrag, { once: true })
  window.addEventListener('pointercancel', endDrag, { once: true })
  event.preventDefault()
}
function onDrag(event: PointerEvent) {
  if (!drag) return
  pos.value = {
    x: Math.max(0, Math.min(window.innerWidth - 80, event.clientX - drag.dx)),
    y: Math.max(0, Math.min(window.innerHeight - 60, event.clientY - drag.dy)),
  }
}
function endDrag() {
  drag = null
  window.removeEventListener('pointermove', onDrag)
  try { localStorage.setItem(STORAGE_POS, JSON.stringify(pos.value)) } catch { /* ignore */ }
}
</script>

<template>
  <Teleport to="body">
  <div class="path-debug" data-testid="path-debug"><div class="pd-window" :style="{ left: pos.x + 'px', top: pos.y + 'px' }">
    <button type="button" class="pd-toggle" @click="toggleDebug()">{{ pathDebug.open ? '关闭调试' : '调试:路径' }}</button>
    <div v-if="pathDebug.open" class="pd-panel">
      <div class="pd-drag" @pointerdown.stop.prevent="startDrag" @pointermove.stop="onDrag" @pointerup="endDrag" @pointercancel="endDrag" title="拖动面板">⋮⋮ 调试面板</div>
      <div class="pd-row">
        <button type="button" :class="{ on: pathDebug.mode === 'pick' }" @click="setMode('pick')">拾取</button>
        <button type="button" :class="{ on: pathDebug.mode === 'delete' }" @click="setMode('delete')">删除</button>
        <button type="button" :class="{ on: pathDebug.mode === 'map' }" @click="setMode('map')">管道映射</button>
      </div>
      <div class="pd-row">
        <span class="pd-label">方向</span>
        <button type="button" :class="{ on: pathDebug.direction }" @click="setDirection(true)">→ true</button>
        <button type="button" :class="{ on: !pathDebug.direction }" @click="setDirection(false)">← false</button>
        <button type="button" @click="undoPick()">撤销</button>
        <button type="button" @click="clearDebug(); output = ''">清空</button>
      </div>
      <div v-if="pathDebug.mode === 'map'" class="pd-map-state">
        映射模式：先点子界面管道，再点整体界面同一位置的管道
        <div v-if="pathDebug.pending" class="pd-pending">已选 {{ pathDebug.pending.scene }} #{{ pathDebug.pending.pipe }}</div>
      </div>
      <div v-if="pathDebug.mode === 'map' && pathDebug.unmapped.length" class="pd-unmapped">
        <div class="pd-head">未映射 {{ pathDebug.unmapped.length }} 条，点一下高亮，再去整体界面点同一位置的管</div>
        <div class="pd-um-list">
          <button v-for="row in pathDebug.unmapped" :key="row.id" type="button" :class="{ on: pathDebug.focus === row.id }" @click="focusUnmapped(row.id)">{{ row.pipeId }}</button>
        </div>
      </div>
      <div class="pd-list">
        <div class="pd-head">设备 {{ devices.length }} · 管道 {{ pipes.length }} · 映射 {{ pathDebug.mapPairs.length }}</div>
        <ol ref="listEl" class="pd-items">
          <li v-for="(pick, index) in pathDebug.picks" :key="`${pick.kind}-${pick.id}-${index}`" :class="pick.kind">
            <span class="pd-kind">{{ pick.kind === 'device' ? '设备' : '管道' }}</span>
            <span class="pd-name">{{ pick.kind === 'pipe' ? pick.pipeId ?? pick.id : pick.id }}</span>
            <button v-if="pick.kind === 'pipe'" type="button" class="pd-dir" :title="pick.forward === false ? 'false（点击改为 true）' : 'true（点击改为 false）'" @click="flipPipePick(index)">{{ pick.forward === false ? '←' : '→' }}</button>
          </li>
          <li v-for="(pair, index) in pathDebug.mapPairs" :key="`map-${index}`" class="pipe">
            <span class="pd-kind">映射</span>
            <span class="pd-name">{{ pair.scene }} #{{ pair.from }} → #{{ pair.to }}</span>
          </li>
        </ol>
      </div>
      <div class="pd-row">
        <button type="button" @click="generate()">输出</button>
        <button type="button" @click="copy()">{{ copied ? '已复制' : '复制' }}</button>
      </div>
      <textarea class="pd-output" readonly :value="output" rows="9" placeholder="点击“输出”生成路径与映射文本" />
    </div>
  </div></div>
  </Teleport>
</template>

<style scoped>
.pd-unmapped{display:flex;flex-direction:column;gap:4px}.pd-um-list{display:flex;flex-wrap:wrap;gap:4px;max-height:18vh;overflow:auto}.pd-um-list button{border:1px solid #e0a9c8;background:#fff2f9;color:#a1146b;border-radius:3px;padding:1px 6px;cursor:pointer;font-size:11px;font-family:ui-monospace,monospace}.pd-um-list button.on{background:#ff2d95;border-color:#ff2d95;color:#fff}
.path-debug{position:fixed;inset:0;z-index:2147483647;pointer-events:none}.pd-window{position:absolute;width:380px;display:flex;flex-direction:column;align-items:stretch;gap:6px;font-size:12px;pointer-events:auto;will-change:left,top}
.pd-toggle{background:#243b53;color:#fff;border:0;border-radius:4px;padding:5px 9px;cursor:pointer;opacity:.85}
.pd-drag{cursor:move;user-select:none;color:#4c6b88;font-size:11px;letter-spacing:1px;padding:2px 0 4px;border-bottom:1px dashed #cfe0ee;margin-bottom:2px;touch-action:none}
.pd-panel{width:100%;background:#fffffff5;border:1px solid #9bb7d4;border-radius:6px;box-shadow:0 4px 18px #1d3550;padding:8px;display:flex;flex-direction:column;gap:6px;max-height:82vh;overflow:auto}
.pd-row{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
.pd-row button{border:1px solid #a9c0d8;background:#f2f8ff;border-radius:4px;padding:3px 7px;cursor:pointer;font-size:11px}
.pd-row button.on{background:#d7ecff;border-color:#5f9fd8;font-weight:600}
.pd-head{color:#5b7793;margin-bottom:3px}
.pd-label{color:#5b7793}
.pd-map-state{font-size:11px;color:#2b5c86;background:#eef7ff;border:1px solid #c3dcf2;border-radius:4px;padding:4px 6px}
.pd-pending{margin-top:2px;color:#a45b00}
.pd-items{margin:0;padding-left:16px;max-height:44vh;overflow:auto}
.pd-items li{line-height:1.5}
.pd-items li.device .pd-kind{color:#b04b00}
.pd-items li.pipe .pd-kind{color:#0a6f8f}
.pd-kind{margin-right:4px}
.pd-name{font-family:ui-monospace,monospace}
.pd-dir{margin-left:4px;color:#0a6f8f;border:1px solid #a9c0d8;background:#eef7ff;border-radius:3px;padding:0 5px;cursor:pointer;font-size:11px}
.pd-output{width:100%;font-family:ui-monospace,monospace;font-size:11px;border:1px solid #b9cde0;border-radius:4px;padding:5px;resize:vertical}
</style>
