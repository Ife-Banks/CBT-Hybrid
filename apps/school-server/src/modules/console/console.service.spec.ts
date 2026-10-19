import { describe, expect, it } from 'vitest';
import type { HttpException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PIN_RESET_HOUR_MS, pinResetCode } from '@cbt/shared-types';
import type { BackupService } from '../backup/backup.service';
import type { CatalogRepository } from '../exam/repositories/catalog.repository';
import { META_KEYS, type MetaRepository } from '../exam/repositories/meta.repository';
import { InMemoryDeviceSecretStore } from '../setup/device-secret.store';
import { ConsoleService } from './console.service';

class FakeMeta implements MetaRepository {
  readonly values = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async set(key: string, value: string): Promise<void> {
    this.values.set(key, value);
  }
}

const SECRET = 'device-secret';

async function build(secret: string | null = SECRET) {
  const meta = new FakeMeta();
  await meta.set(META_KEYS.consolePinHash, await argon2.hash('111111'));
  const secrets = new InMemoryDeviceSecretStore();
  if (secret !== null) await secrets.save(secret);
  const service = new ConsoleService(meta, {} as CatalogRepository, {} as BackupService, secrets);
  return { meta, secrets, service };
}

/** The catalogue code and HTTP status carried by a rejected call. */
async function rejection(promise: Promise<unknown>): Promise<{ status: number; code: string }> {
  const error = (await promise.catch((thrown: unknown) => thrown)) as HttpException;
  return {
    status: error.getStatus(),
    code: (error.getResponse() as { code: string }).code,
  };
}

describe('ConsoleService.resetPin (API spec 12.2)', () => {
  it('accepts the code for the current hour and replaces the PIN', async () => {
    const { meta, service } = await build();
    const code = pinResetCode(SECRET, new Date());

    await expect(service.resetPin(code, '222222')).resolves.toEqual({ success: true });

    const hash = meta.values.get(META_KEYS.consolePinHash) as string;
    expect(await argon2.verify(hash, '222222')).toBe(true);
  });

  it('accepts the code for the previous hour', async () => {
    const { service } = await build();
    const previous = new Date(Date.now() - PIN_RESET_HOUR_MS);
    const code = pinResetCode(SECRET, previous);

    await expect(service.resetPin(code, '222222')).resolves.toEqual({ success: true });
  });

  it('rejects an invalid code without changing the PIN', async () => {
    const { meta, service } = await build();
    const before = meta.values.get(META_KEYS.consolePinHash);

    const error = await rejection(service.resetPin('00000000', '222222'));

    expect(error.status).toBe(401);
    expect(error.code).toBe('INVALID_CREDENTIALS');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBe(before);
  });

  it('rejects a code from two hours ago', async () => {
    const { service } = await build();
    const stale = new Date(Date.now() - 2 * PIN_RESET_HOUR_MS);
    const code = pinResetCode(SECRET, stale);

    await expect(service.resetPin(code, '222222')).rejects.toThrow();
  });

  it('rejects any code when the server has not been activated', async () => {
    const { meta, service } = await build(null);
    const before = meta.values.get(META_KEYS.consolePinHash);

    const error = await rejection(service.resetPin('12345678', '222222'));

    expect(error.status).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(meta.values.get(META_KEYS.consolePinHash)).toBe(before);
  });
});
