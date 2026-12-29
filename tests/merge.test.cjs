const test = require('node:test')
const assert = require('node:assert/strict')
const { blankDay, mergePlanner, applyChoice } = require('../merge.js')
const date = '2027-01-01'
function sample() {
  return {version:1,weekStart:1,tasks:['t1','t2','t3'].map((id,color)=>({id,color,name:id,glyph:'star'})),days:{}}
}
test('first sync combines two old stores without changing the source objects',()=>{
  const a=sample(), b=sample()
  a.days[date]=blankDay()
  b.days[date]=blankDay()
  a.days[date].slots[2]='t1'
  b.days[date].slots[5]='t2'
  b.days[date].note='desktop'
  const {state,conflicts}=mergePlanner(sample(),a,b)
  assert.deepEqual(conflicts,[])
  assert.deepEqual(state.days[date].slots.filter(Boolean),['t1','t2'])
  assert.equal(state.days[date].note,'desktop')
  assert.deepEqual(a.days[date].slots.filter(Boolean),['t1'])
  assert.deepEqual(mergePlanner(sample(),a,state),{state,conflicts:[]})
})
test('deletion is an edit, including deletion of the last nonempty day',()=>{
  const b=sample()
  b.days[date]=blankDay()
  b.days[date].note='entry'
  assert.deepEqual(mergePlanner(b,sample(),b),{state:sample(),conflicts:[]})
  assert.deepEqual(mergePlanner(b,b,sample()),{state:sample(),conflicts:[]})
})
test('conflicting edits stay recoverable across serialization',()=>{
  const base=sample()
  base.days[date]=blankDay()
  base.days[date].note='old'
  const a=structuredClone(base), b=structuredClone(base)
  a.days[date].note='phone'
  b.days[date].note='desktop'
  a.days[date].slots[20]='t2'
  b.days[date].slots[20]='t3'
  b.tasks.splice(1,1)
  const {state,conflicts}=JSON.parse(JSON.stringify(mergePlanner(base,a,b)))
  assert.equal(conflicts.length,2)
  assert.equal(state.days[date].slots[20],'t3')
  for (const c of conflicts) assert.ok(applyChoice(state,c,true))
  assert.equal(state.days[date].note,'desktop\n\nphone')
  assert.equal(state.days[date].slots[20],'t2')
  assert.ok(state.tasks.find(t=>t.id==='t2'))
})
test('scheduling a task during remote removal keeps a usable definition',()=>{
  const local=sample(), remote=sample()
  local.days[date]=blankDay()
  local.days[date].slots[3]='t1'
  remote.tasks.shift()
  const {state}=mergePlanner(sample(),local,remote)
  assert.ok(state.tasks.some(task=>task.id==='t1'))
})
