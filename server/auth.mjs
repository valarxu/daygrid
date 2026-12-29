import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const options = { N:32768, r:8, p:3, maxmem:64*1024*1024 }
export const digest = token => createHash('sha256').update(token).digest('hex')
export const token = () => randomBytes(32).toString('hex')
export async function verifier(password,salt=randomBytes(16).toString('hex')) {
  const hash = await derive(password,Buffer.from(salt,'hex'),64,options)
  return ['scrypt-v1',salt,hash.toString('hex')].join(':')
}
export async function verify(password, encoded) {
  const candidate = await verifier(password,encoded.split(':')[1])
  return timingSafeEqual(Buffer.from(candidate),Buffer.from(encoded))
}
