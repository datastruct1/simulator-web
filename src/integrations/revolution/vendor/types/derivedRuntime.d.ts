import { evaluateProcedure } from './procedure';
import type { Runtime } from './runtime';
export type DerivedState = Readonly<{
    processId: string | null;
    devices: Runtime['devices'];
    evidence: 'user-confirmed' | 'handbook-text' | 'wpf-gate' | 'old-web-candidate' | 'model-self-test';
    scoreEligible: false;
    physicalFlow: false;
    stages: ReturnType<typeof evaluateProcedure> | null;
    branches: readonly unknown[];
    edges: Readonly<Record<string, unknown>>;
    completion: 'unconfirmed';
    preserveFillIsNotPhysicalResidue: true;
}>;
/** Canonical derived view; recomputed from state after every reducer event and reproduced by replay. */
export declare function deriveRuntime(state: Runtime, options?: {
    stopView: 'clear' | 'static-accessibility';
}): DerivedState;
