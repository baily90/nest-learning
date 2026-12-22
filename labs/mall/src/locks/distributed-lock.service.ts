import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';
import { randomUUID } from 'crypto';

@Injectable()
export class DistributedLockService implements OnModuleInit, OnModuleDestroy {
  private client: RedisClientType;

  async onModuleInit() {
    this.client = createClient({ url: `redis://${process.env.REDIS_HOST ?? 'localhost'}:6379` });
    await this.client.connect();
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  async acquireLock(key: string, ttlMs: number): Promise<() => void> {
    const token = randomUUID();
    const ok = await this.client.set(key, token, { PX: ttlMs, NX: true });
    if (!ok) throw new Error('锁被占用');
    return async () => {
      await this.client.eval(
        "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
        { keys: [key], arguments: [token] },
      );
    };
  }
}
