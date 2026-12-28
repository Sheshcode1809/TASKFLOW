import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const source = readFileSync(new URL('../src/model.ts', import.meta.url), 'utf8')
  .replace("import seedTemplate from '../../shared/seed.json'",
    'const seedTemplate = ' + readFileSync(new URL('../../shared/seed.json', import.meta.url), 'utf8'))
const js = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
const model = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'))
function fixture() {
  const w = model.makeSeed()
  w.tasks.push({ ...model.newTask('Test task'), id: 'task-1',
    subtasks: [{ id: 'sub-test', title: 'Step', completed: true, children: [] }] })
  w.timeBlocks.push({ id: 'block-2', title: 'Test block', date: model.day(), start: '09:00', end: '10:00', taskId: 'task-1', completed: false })
  return w
}

test('moving a task to Completed updates the list, schedule and XP together', () => {
  const w = fixture()
  const task = w.tasks.find(t => t.id === 'task-1')
  const before = model.xpTotal(w)
  const next = model.moveTask(w, task.id, 'Completed')
  assert.equal(next.tasks.find(t => t.id === task.id).completed, true)
  assert.equal(next.timeBlocks.find(b => b.taskId === task.id).completed, true)
  assert.equal(model.xpTotal(next), before + task.xp)
  assert.equal(model.xpTotal(model.completeTask(next, task.id, true)), before + task.xp)
  assert.equal(model.xpTotal(model.completeTask(next, task.id, false)), before)
})

test('recurrence creates one next occurrence with reset subtasks', () => {
  const w = fixture()
  w.tasks[0].recurrence = 'daily'
  const next = model.completeTask(w, 'task-1', true)
  const occurrence = next.tasks.find(t => t.id === 'task-1-next')
  assert.equal(occurrence.due, model.shiftDay(model.day(), 1))
  assert.equal(occurrence.completed, false)
  assert.ok(occurrence.subtasks.every(s => !s.completed))
  const reopened = model.completeTask(next, 'task-1', false)
  const again = model.completeTask(reopened, 'task-1', true)
  assert.equal(again.tasks.filter(t => t.id === 'task-1-next').length, 1)
})

test('habit and reward changes update the ledger', () => {
  const w = fixture()
  const next = model.toggleHabit(w, 'habit-1')
  assert.ok(next.habits[0].checks.includes(model.day()))
  assert.equal(model.xpTotal(next), model.xpTotal(w) + 15)
  const redeemed = model.redeem(next, 'reward-1')
  assert.equal(model.coins(redeemed), model.coins(next) - 20)
  assert.equal(redeemed.redemptions.length, 1)
})

test('linked schedule blocks complete their task', () => {
  const w = fixture()
  const next = model.toggleBlock(w, 'block-2')
  assert.equal(next.tasks.find(t => t.id === 'task-1').status, 'Completed')
  assert.equal(next.timeBlocks.find(b => b.id === 'block-2').completed, true)
})

test('fresh workspaces have no preadded tasks and cleanup preserves personal tasks', () => {
  const w = model.makeSeed()
  assert.equal(w.tasks.length, 0)
  assert.equal(w.timeBlocks.length, 0)
  w.tasks.push({ ...model.newTask('Demo'), id: 'task-1' }, { ...model.newTask('Personal'), id: 'personal-task' })
  w.timeBlocks.push(
    { id: 'block-1', title: 'Demo', date: model.day(), start: '08:00', end: '09:00', taskId: 'task-1', completed: false },
    { id: 'personal-block', title: 'Personal', date: model.day(), start: '10:00', end: '11:00', taskId: 'task-1', completed: false },
  )
  w.ledger.push({ id: 'task:task-1', date: model.day(), xp: 20, coins: 4, source: 'task' })
  const clean = model.removePreaddedTasks(w)
  assert.deepEqual(clean.tasks.map(t => t.id), ['personal-task'])
  assert.deepEqual(clean.timeBlocks.map(b => [b.id, b.taskId]), [['personal-block', '']])
  assert.ok(!clean.ledger.some(e => e.id === 'task:task-1'))
})
