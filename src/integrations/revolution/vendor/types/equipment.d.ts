export type Equipment = Readonly<{
    id: string;
    businessId: string;
    legacyName: string | null;
    kind: 'pump' | 'hose' | 'valve' | 'unknown';
    identityStatus: 'provisional';
}>;
/** Stable mechanical namespace; functional naming is not guessed where source evidence is incomplete. */
export declare const equipment: readonly Equipment[];
