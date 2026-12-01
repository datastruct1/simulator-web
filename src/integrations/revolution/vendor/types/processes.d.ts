/** Product definitions extracted from the supplied handbook; unresolved picture claims remain unverified. */
export type Stage = Readonly<{
    name: string;
    equipment: readonly string[];
    evidence: 'handbook' | 'ppt-text';
    order: 'group' | 'sequence';
}>;
export type Process = Readonly<{
    id: string;
    name: string;
    medium: string;
    direction: string;
    stages: readonly Stage[];
    completion: 'unconfirmed';
    notes: readonly string[];
}>;
export declare const processes: readonly Process[];
