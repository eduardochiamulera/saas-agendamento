import { argon2, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
export const token = () => randomBytes(32).toString('base64url');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
async function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    argon2(
      'argon2id',
      { message: password, nonce: salt, parallelism: 1, passes: 2, memory: 19456, tagLength: 32 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function hash(password: string) {
  const salt = token();
  return 'v1:' + salt + ':' + (await derive(password, salt)).toString('hex');
}
export async function verify(password: string, stored: string | null) {
  const [version, salt, key] = (stored ?? '').split(':');
  const bytes = await derive(password, salt || token());
  return (
    version === 'v1' &&
    /^[a-f0-9]{64}$/.test(key) &&
    timingSafeEqual(bytes, Buffer.from(key, 'hex'))
  );
}
