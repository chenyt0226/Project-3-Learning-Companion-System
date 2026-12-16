/** 伴学 V1 交接草案。写请求的 requestKey 对应 HTTP Idempotency-Key。 */
export type ID = string
export type TaskStatus = 'OPEN' | 'CLAIMABLE' | 'FULL' | 'PENDING' | 'REVISE' | 'REWARDED' | 'MISSED' | 'REJECTED' | 'CANCELLED'
export type PublishRun = {
  title: string
  description: string
  reward: number
  dueAt: string  // ISO 8601，携带时区
  repeat: 'NONE' | 'DAILY' | 'WEEKLY'
} & (
  | { kind: 'REQUIRED', lifeLoss: number, moodLoss: number }
  | { kind: 'BOUNTY', capacity: number | null }
) & (
  | { review: 'AUTO' }
  | { review: 'MANUAL', evidence: string, retryLimit: number | null }
)
export interface TaskRow {
  runId: ID
  title: string
  reward: number
  dueAt: string
  status: TaskStatus
  canRevoke: boolean
}
export interface Snapshot {
  version: number
  classId: ID
  groupId: ID
  studentId: ID
  wallet: { balance: number, earnedThisWeek: number }
  pet: { version: number, level: number, xp: number, nextXp: number | null, hp: number, satiety: number, mood: number }
  inventory: Record<string, number>
  tasks: TaskRow[]
}
export type Write<T> = { requestKey: string, body: T }
export type Receipt = { operationId: ID, snapshot: Snapshot }
export type Order = { productId: ID, quantity: number, priceVersion: number, recipientId?: ID }
export type Feed = { productId: ID, petVersion: number }
export type LevelUp = { expectedLevel: number, petVersion: number }
export type ErrorCode = 'FORBIDDEN' | 'EXPIRED' | 'FULL' | 'INSUFFICIENT_BALANCE' | 'OUT_OF_STOCK' | 'OFF_SHELF' | 'PRICE_CHANGED' | 'STALE_STATE' | 'ALREADY_OWNED' | 'ALREADY_SUBMITTED' | 'IN_PROGRESS' | 'NOT_FOUND'
export interface ApiError { code: ErrorCode, message: string, currentVersion?: number }
export interface PetEvent {
  id: ID
  cursor: string
  kind: 'NEW_TASK' | 'REQUIRED_DUE' | 'BOUNTY_DUE' | 'APPROVED' | 'REJECTED' | 'REWARD' | 'HUNGRY' | 'LOW_HP' | 'READY' | 'DEMOTED' | 'GIFT' | 'TASK_CHANGED'
  targetId: ID
  version: number
  validUntil: string | null
  message: string
}
export interface DemoApi {
  snapshot(): Promise<Snapshot>
  publish(classId: ID, input: Write<PublishRun>): Promise<{runId: ID}>
  complete(runId: ID, input: Write<Record<string, never>>): Promise<Receipt>
  order(input: Write<Order>): Promise<Receipt>
  feed(input: Write<Feed>): Promise<Receipt>
  levelUp(input: Write<LevelUp>): Promise<Receipt>
  events(after: string): Promise<PetEvent[]>
}
