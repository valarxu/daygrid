import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { spawn,spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { gzipSync } from 'node:zlib'
import { blankDay, upgradePlanner } from '../merge.js'

test('private planner, persistent SQLite, optimistic writes and revocable sessions', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'daygrid-'))
  const temp=createServer().listen(0,'127.0.0.1')
  await once(temp,'listening')
  const port=temp.address().port
  temp.close()
  const base='http://127.0.0.1:'+port
  const origin='https://planner.example'
  const env={...process.env,DB_PATH:join(dir,'planner.sqlite'),BIND:'127.0.0.1',PORT:String(port),APP_ORIGIN:origin}
  const script='server/server.mjs'
  let proc
  async function start() {
    proc=spawn(process.execPath,[script],{env,stdio:'inherit'})
    for(let i=0;i<100;i++) {
      try { if ((await fetch(base+'/api/health')).ok) return } catch {}
      await delay(30)
    }
    throw Error('Server failed to start')
  }
  async function stop() {
    if (!proc || proc.exitCode!==null) return
    const done=once(proc,'exit')
    proc.kill()
    await done
  }
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
  const password=randomUUID()
  const setup=()=>spawnSync(process.execPath,[script,'init'],{env,input:password})
  assert.equal(setup().status,0)
  assert.notEqual(setup().status,0)
  await start()
  const api=(path,cookie='',payload,headers={})=>fetch(base+'/api/'+path,{
    method:!payload?'GET':path==='state'?'PUT':'POST',
    headers:{origin,cookie,'Content-Type':'application/json',...headers},
    body:payload && (Buffer.isBuffer(payload)?payload:JSON.stringify(payload))
  })
  const expectStatus=async (request,status)=>{
    const res=await request
    assert.equal(res.status,status)
    assert.equal(res.headers.get('cache-control'),'no-store')
    return res
  }
  await expectStatus(api('state'),401)
  const login={username:'admin',password}
  await expectStatus(api('login','',login,{origin:'https://untrusted.invalid'}),403)
  const cookieOf=res=>{
    const raw=res.headers.get('set-cookie')
    assert.match(raw,/^__Host-daygrid=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=\d+; Secure$/)
    return raw.split(';')[0]
  }
  const first=await expectStatus(api('login','',login),200)
  const a=cookieOf(first), b=cookieOf(await expectStatus(api('login','',login),200))
  assert.equal((await first.json()).state,null)
  const day=blankDay()
  day.note=randomUUID()
  const state={version:1,weekStart:1,tasks:[{id:'t1',name:'A',glyph:'book',color:1}],days:{'2027-01-01':day}}
  const payload={revision:0,state}
  await expectStatus(api('state','',payload),401)
  await expectStatus(api('state',a,{revision:0,state:{...state,tasks:[]}}),400)
  const writes=await Promise.all([api('state',a,payload),api('state',b,payload)])
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409])
  assert.deepEqual(await writes.find(r=>r.status===409).json(),{revision:1,state})
  await expectStatus(api('state?since=1',a),204)
  await expectStatus(api('state',b,gzipSync(JSON.stringify({...payload,revision:1})),{'Content-Encoding':'gzip'}),200)
  await stop()
  await start()
  const result=await (await expectStatus(api('state',a),200)).json()
  assert.equal(result.revision,2)
  assert.deepEqual(result.state,state)
  const updated=structuredClone(state)
  updated.version=2
  updated.tasks.push({id:'t8',name:'睡觉',glyph:'moon',color:8},{id:'t9',name:'旅游',glyph:'travel',color:9})
  updated.days['2027-01-01'].slots.splice(0,2,'t8','t9')
  await expectStatus(api('state',a,{revision:2,state:updated}),200)
  assert.deepEqual((await (await api('state',b)).json()).state,updated)
  const renamed=upgradePlanner(updated)
  await expectStatus(api('state',b,{revision:3,state:renamed}),200)
  assert.deepEqual((await (await api('state',a)).json()).state,renamed)
  renamed.tasks[2].glyph='unsupported'
  await expectStatus(api('state',b,{revision:4,state:renamed}),400)
  const replacement=randomUUID()
  const changed=cookieOf(await expectStatus(api('password',a,{password,replacement}),200))
  await expectStatus(api('state',a),401)
  await expectStatus(api('state',b),401)
  await expectStatus(api('state',changed),200)
  await expectStatus(api('logout',changed,{}),204)
  await expectStatus(api('state',changed),401)
  await expectStatus(api('login','',login),401)
  await expectStatus(api('login','',{...login,password:replacement}),200)
})
