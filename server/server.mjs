import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { digest,token,verifier,verify } from './auth.mjs'

process.umask(0o077)
const db = new DatabaseSync(process.env.DB_PATH || '/data/daygrid.sqlite')
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = FULL;
  PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS account (
    id INTEGER PRIMARY KEY CHECK (id=1), verifier TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    hash TEXT PRIMARY KEY, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS planner (
    id INTEGER PRIMARY KEY CHECK (id=1), revision INTEGER NOT NULL, state TEXT
  );
  INSERT OR IGNORE INTO planner VALUES (1,0,NULL);
`)
const query = sql => db.prepare(sql)
const account = () => query('SELECT verifier FROM account WHERE id=1').get()?.verifier

// One-time local provisioning, never exposed through HTTP. Refuse to replace a user.
if (process.argv[2]==='init') {
  if (account()) throw Error('Account already initialized')
  const password = readFileSync(0,'utf8').replace(/\r?\n$/,'')
  if (password.length<10 || password.length>512) throw Error('Expected 10–512 characters')
  const encoded = await verifier(password)
  query('INSERT INTO account VALUES(1,?)').run(encoded)
  db.close()
  console.log('Admin initialized')
  process.exit(0)
}
const origin = new URL(process.env.APP_ORIGIN || 'https://schedule.blackmstone.site')
const secure = origin.protocol==='https:'
if (!secure && !['127.0.0.1','localhost'].includes(origin.hostname)) throw Error('HTTPS required')
const cookie = secure ? '__Host-daygrid' : 'local-daygrid'
const lifetime = 30*86400
const failures = new Map()
let checking = 0
const limit = 6*1024*1024
const glyphs = new Set('dumbbell language book game pot tv coffee work moon travel star'.split(' '))
const record = value => value && typeof value==='object' && !Array.isArray(value)
const fields = (obj,names) => record(obj) && Object.keys(obj).every(k=>names.includes(k))

function valid(state) {
  if (!fields(state,['version','weekStart','tasks','days']) || ![1,2,3].includes(state.version) ||
      ![0,1].includes(state.weekStart) || !record(state.days) ||
      !Array.isArray(state.tasks) || !state.tasks.length || state.tasks.length>500) return false
  const ids = new Set()
  for (const task of state.tasks) {
    if (!fields(task,['id','glyph','name','color']) || typeof task.id!=='string' ||
        !/^t[0-9]{1,30}$/.test(task.id) || ids.has(task.id) || !glyphs.has(task.glyph) ||
        typeof task.name!=='string' || !task.name.trim() || [...task.name].length>4 ||
        !Number.isInteger(task.color) || task.color<0 || task.color>9) return false
    ids.add(task.id)
  }
  return Object.entries(state.days).every(([key,day])=>{
    if (!/^(19|20|21)\d\d-\d\d-\d\d$/.test(key) || !Number.isFinite(Date.parse(key)) ||
        new Date(key).toISOString().slice(0,10)!==key) return false
    return fields(day,['note','slots']) && typeof day.note==='string' && Array.isArray(day.slots) &&
      day.slots.length===48 && day.slots.every(id=>id===null || ids.has(id))
  })
}
function fail(status) { throw Object.assign(new Error(),{status}) }
async function readBody(req,max=4096) {
  const parts = []
  let bytes = 0
  for await (const part of req) {
    bytes+=part.length
    if (bytes>max) fail(413)
    parts.push(part)
  }
  let buf = Buffer.concat(parts)
  if (req.headers['content-encoding']==='gzip' && max===limit) {
    try { buf=gunzipSync(buf,{maxOutputLength:max}) } catch { fail(413) }
  }
  try {
    const obj=JSON.parse(buf)
    if (record(obj)) return obj
  } catch { /* Do not echo input. */ }
  fail(400)
}
function send(res,status,content={}) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
  res.end(status===204?'':JSON.stringify(content))
}
function setCookie(res,value,age) {
  res.setHeader('Set-Cookie',cookie+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':''))
}
function issue(res) {
  const value=token()
  const expires=Date.now()+lifetime*1000
  query('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  query('INSERT INTO sessions VALUES(?,?)').run(digest(value),expires)
  setCookie(res,value,lifetime)
  return expires
}
function snapshot() {
  const row=query('SELECT revision,state FROM planner WHERE id=1').get()
  return { revision:row.revision, state:JSON.parse(row.state) }
}
async function authenticate(req,username,password) {
  const address=req.headers['x-real-ip'] || req.socket.remoteAddress
  const now=Date.now()
  for (const [ip,f] of failures) if (f.until<=now) failures.delete(ip)
  if (checking>=2 || failures.get(address)?.count>=8 || failures.size>10000) fail(429)
  if (typeof password!=='string'|| password.length>512) fail(400)
  const encoded=account()
  if (!encoded) fail(503)
  checking++
  try {
    if (!await verify(password,encoded) || username!=='admin' || encoded!==account()) {
      const f=failures.get(address)||{count:0,until:now+600000}
      f.count++
      failures.set(address,f)
      fail(401)
    }
    failures.delete(address)
    return encoded
  } finally { checking-- }
}

async function handle(req,res) {
  const url = new URL(req.url,origin)
  const key = req.method+' '+url.pathname
  if (key==='GET /api/health') return send(res,200,{ok:true})
  if (req.method!=='GET') {
    if (req.headers.origin!==origin.origin) fail(403)
    if (req.headers['content-type']?.split(';')[0]!=='application/json') fail(415)
  }
  const raw = (req.headers.cookie||'').split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1)
  const hash=raw ? digest(raw) : ''
  if (key==='POST /api/login') {
    const {username,password}=await readBody(req)
    await authenticate(req,username,password)
    query('DELETE FROM sessions WHERE hash=?').run(hash)
    return send(res,200,{expires:issue(res),...snapshot()})
  }
  if (key==='POST /api/logout') {
    query('DELETE FROM sessions WHERE hash=?').run(hash)
    setCookie(res,'',0)
    return send(res,204)
  }
  const session = () => query('SELECT expires FROM sessions WHERE hash=? AND expires>?').get(hash,Date.now())
  const active = session()
  if (!active) fail(401)
  if (key==='POST /api/password') {
    const {password,replacement} = await readBody(req)
    if (typeof replacement!=='string' || replacement.length<12 || replacement.length>512) fail(400)
    const encoded=await authenticate(req,'admin',password)
    const next=await verifier(replacement)
    if (!session() || account()!==encoded) fail(401)
    db.exec('BEGIN IMMEDIATE')
    try {
      query('UPDATE account SET verifier=? WHERE id=1').run(next)
      db.exec('DELETE FROM sessions')
      const expires=issue(res)
      db.exec('COMMIT')
      return send(res,200,{expires})
    } catch (error) {db.exec('ROLLBACK');throw error}
  }
  if (key==='GET /api/state') {
    const {revision}=query('SELECT revision FROM planner WHERE id=1').get()
    if (String(revision)===url.searchParams.get('since')) return send(res,204)
    return send(res,200,{expires:active.expires,...snapshot()})
  }
  if (key==='PUT /api/state') {
    const {state,revision}=await readBody(req,limit)
    if (!session()) fail(401)
    if (!Number.isSafeInteger(revision)||!valid(state)) fail(400)
    const result=query('UPDATE planner SET revision=revision+1,state=? WHERE id=1 AND revision=?').run(JSON.stringify(state),revision)
    if (!result.changes) return send(res,409,snapshot())
    return send(res,200,{revision:revision+1})
  }
  fail(404)
}
const server=createServer((req,res)=>handle(req,res).catch(err=>{
  if (!err.status) console.error('API error:',err.code||err.name)
  if (!res.headersSent) send(res,err.status||500)
  else res.destroy()
}))
server.requestTimeout=30000
server.listen(Number(process.env.PORT||3000),process.env.BIND || '0.0.0.0')
process.on('SIGTERM',()=>server.close(()=>{db.close();process.exit(0)}))
