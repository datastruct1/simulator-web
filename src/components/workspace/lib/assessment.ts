import type { OperationSession, TheorySession, ScoreDetail, WorkspaceScore, WorkspaceQuestion } from '../../../data/workspace'
import { applySensors, createScoringSession, settleSession, type AssessmentDefinition } from '../../../integrations/revolution/core/index'
import { answerLetters, correctIds, newId, round } from './domain'

// Encode the selected option set as a scalar. Revolution compares and scores it.
function mask(question: WorkspaceQuestion, ids: readonly string[]) {
  return question.options.reduce((bits, option, index) => ids.includes(option.id) ? bits | (1 << index) : bits, 0)
}
function grade(questions: readonly WorkspaceQuestion[], answers: Record<string, string[]>, maxScore: number) {
  const weight = questions.reduce((sum, q) => sum + q.points, 0) || 1
  const definition: AssessmentDefinition = {
    id: 'theory', flowId: null, wpfName: 'Theory', file: '', sourceVersion: '1', sha256: '', maxScore,
    defaultRuleWeight: 0, weightSum: questions.length ? 1 : 0, unresolved: [], historical: [], provisional: false, weightNormalized: true,
    stages: [{ name: '理论题', triggers: [], conditions: questions.map((q, i) => ({ id: `q${i}`, names: [`q${i}`], type: 'EqualsTo', target: mask(q, correctIds(q)), weight: q.points / weight, declaredWeight: q.points, message: null, evidence: 'provisional' })) }],
  }
  const values = Object.fromEntries(questions.flatMap((q, i) => answers[q.id]?.length ? [[`q${i}`, mask(q, answers[q.id]!)]] : []))
  return settleSession(applySensors(createScoringSession('theory', { definition }), values))
}
export function answerIsCorrect(question: WorkspaceQuestion, ids: string[]) {
  return grade([question], { [question.id]: ids }, 100).assessment.details[0]?.passed === true
}
export function theorySettlement(session: TheorySession) {
  const settlement = grade(session.questions, session.answers, session.maxScore)
  const details: ScoreDetail[] = settlement.assessment.details.map((rule, i) => {
    const question = session.questions[i]!, answers = session.answers[question.id] ?? []
    return { id: question.id, kind: 'question', title: question.content, type: question.type, deviceId: '', response: answerLetters(question, answers), expected: answerLetters(question, correctIds(question)), passed: rule.passed,
      maxScore: rule.maxScore, score: rule.scoreChange, message: rule.passed ? '答案一致' : answers.length ? '答案不一致' : '本题未作答', explanation: question.explanation, question }
  })
  return { score: round(settlement.finalScore), details }
}
export function makeScore(session: TheorySession | OperationSession, kind: 'theory' | 'operation', details: ScoreDetail[], reason: 'manual' | 'timeout', now: number, score: number): WorkspaceScore {
  const rows = details.filter(detail => detail.kind !== 'penalty')
  return { id: newId('score'), studentId: session.studentId, studentNo: session.studentNo, studentName: session.studentName, title: session.title, kind,
    mode: session.mode, taskId: session.taskId, category: kind === 'theory' ? session.mode === 'exam' ? '理论考评' : '理论练习' : session.mode === 'exam' ? '操作考评' : '操作练习',
    startedAt: session.startedAt, submittedAt: new Date(now).toISOString(), durationSeconds: Math.max(0, Math.round((now - session.startedAt) / 1000)), score, maxScore: session.maxScore,
    accuracy: rows.length ? round(rows.filter(row => row.passed).length / rows.length * 100) : 0, passed: score / session.maxScore * 100 >= session.passPercent, scoreVisible: session.scoreVisible, reason,
    notes: '由 Revolution 评分会话结算。', details: details.map(row => ({ ...row, maxScore: round(row.maxScore), score: round(row.score) })) }
}
