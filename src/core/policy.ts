/** Workflow launch is independent; sequencing constraints belong solely to assessment policy. */
export type ProcessDefinition=Readonly<{id:string;requiresPrevious?:readonly string[]}>
export type AssessmentPolicy=Readonly<{requiredCompleted:readonly string[];orderedSequences:readonly (readonly string[])[]}>
export function canLaunchWorkflow(definitions:readonly ProcessDefinition[],id:string):boolean{return definitions.some(d=>d.id===id)}
export function evaluateAssessment(completed:readonly string[],policy:AssessmentPolicy){
 const missing=policy.requiredCompleted.filter(id=>!completed.includes(id))
 const orderViolations=policy.orderedSequences.flatMap(sequence=>{let last=-1;const violations:string[]=[];for(const id of sequence){const index=completed.indexOf(id);if(index>=0){if(index<last)violations.push(id);last=index}}return violations})
 return {passed:missing.length===0&&orderViolations.length===0,missing,orderViolations}
}