import { computed, shallowRef, onScopeDispose, type ComputedRef } from 'vue'
import { revolutionSession } from './session'
import { corePipeStates, mappingCounts } from './pipeAdapter'
import type { PipeDrawing } from '../../components/scene/pipingGeometry'
import type { SceneDefinition } from '../../types/scene'

export function useBunkeringCore(scene: ComputedRef<SceneDefinition>, drawing: ComputedRef<PipeDrawing>) {
  const frame = shallowRef({ runtime: revolutionSession.runtime, derived: revolutionSession.derived })
  onScopeDispose(revolutionSession.subscribe((runtime, derived) => { frame.value = { runtime, derived } }))
  const runtime = computed(() => frame.value.runtime)
  const pipeStates = computed(() => corePipeStates(scene.value.id, drawing.value, frame.value.runtime, frame.value.derived))
  const counts = computed(() => mappingCounts(scene.value.id, drawing.value))
  return { pipeStates, counts, runtime }
}
