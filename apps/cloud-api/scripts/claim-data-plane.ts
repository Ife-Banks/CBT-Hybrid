import { createPrivateKey, createPublicKey, generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

async function main(): Promise<void> {
const challengeToken = required('DATA_PLANE_CHALLENGE_TOKEN');
const endpoint = secureHttpsUrl(required('DATA_PLANE_ENDPOINT'), 'DATA_PLANE_ENDPOINT');
const claimUrl = secureHttpsUrl(required('PLATFORM_CLAIM_URL'), 'PLATFORM_CLAIM_URL');
const keyPath = resolve(required('DATA_PLANE_PRIVATE_KEY_PATH'));

let privateKey;
if (existsSync(keyPath)) {
  privateKey = createPrivateKey(readFileSync(keyPath, 'utf8'));
  if (privateKey.asymmetricKeyType !== 'ed25519') {
    throw new Error('Existing data-plane key must be Ed25519');
  }
} else {
  const pair = generateKeyPairSync('ed25519');
  mkdirSync(dirname(keyPath), { recursive: true, mode: 0o700 });
  writeFileSync(keyPath, pair.privateKey.export({ format: 'pem', type: 'pkcs8' }), {
    encoding: 'utf8',
    mode: 0o600,
    flag: 'wx',
  });
  privateKey = pair.privateKey;
}

const publicDer = createPublicKey(privateKey).export({ format: 'der', type: 'spki' });
const publicKey = publicDer.subarray(-32).toString('base64url');
const signedMessage = `${challengeToken}\n${endpoint}\n1`;
const signature = sign(null, Buffer.from(signedMessage, 'utf8'), privateKey).toString('base64url');

const response = await fetch(claimUrl, {
  method: 'POST',
  redirect: 'error',
  signal: AbortSignal.timeout(10_000),
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    token: challengeToken,
    endpoint,
    protocol_version: 1,
    public_key: publicKey,
    signature,
  }),
});
if (!response.ok) {
  throw new Error(`Platform claim failed with HTTP ${response.status}; token and key were not printed`);
}
const result = (await response.json()) as { status?: string; protocol_version?: number };
if (result.status !== 'verified' || result.protocol_version !== 1) {
  throw new Error('Platform returned an unexpected verification response');
}
console.log(`School data-plane endpoint verified for protocol ${result.protocol_version}.`);
console.log(`Private key saved at ${keyPath}; restrict file access to the school API service account.`);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unexpected claim failure';
  console.error(message);
  process.exitCode = 1;
});

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function secureHttpsUrl(value: string, name: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute HTTPS URL`);
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new Error(`${name} must be HTTPS and must not contain credentials, query, or fragment`);
  }
  return url.toString().replace(/\/$/, '');
}
