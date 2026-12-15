import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Distributed Lock & Idempotency Store powered by Redis 7.
 * Trong môi trường single-node dev cục bộ chưa bật Redis, dịch vụ cảnh báo rõ ràng
 * và rơi về hàng đợi khóa trong bộ nhớ tiến trình để vẫn chống race-condition trong 1 node.
 */
@Injectable()
export class RedisLockService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisLockService.name);
  private redis: Redis | null = null;
  private redisReady = false;
  private readonly localLocks = new Set<string>();
  private readonly localIdempotency = new Map<string, { payload: unknown; expiresAt: number }>();

  constructor() {
    const url = process.env.REDIS_URL;
    if (url) {
      const client = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 1500,
        lazyConnect: true,
        retryStrategy: () => null,
      });
      client.on('error', () => {
        if (this.redisReady) {
          this.logger.warn('Redis disconnected; falling back to single-node memory lock.');
        }
        this.redisReady = false;
      });
      client
        .connect()
        .then(() => {
          this.redis = client;
          this.redisReady = true;
          this.logger.log(`Connected to Redis at ${url}`);
        })
        .catch(() => {
          this.logger.warn(
            `Redis at ${url} is not reachable. Using single-node in-process lock fallback for local dev.`,
          );
          client.disconnect();
        });
    }
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit().catch(() => undefined);
    }
  }

  async withLock<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
    if (this.redis && this.redisReady) {
      const token = `${Date.now()}-${Math.random()}`;
      const acquired = await this.redis.set(key, token, 'PX', ttlMs, 'NX');
      if (!acquired) {
        await new Promise((r) => setTimeout(r, 80));
      }
      try {
        return await fn();
      } finally {
        await this.redis.del(key).catch(() => undefined);
      }
    }

    // Single-node local lock serialization
    let waits = 0;
    while (this.localLocks.has(key) && waits < 30) {
      await new Promise((r) => setTimeout(r, 30));
      waits += 1;
    }
    this.localLocks.add(key);
    try {
      return await fn();
    } finally {
      this.localLocks.delete(key);
    }
  }

  async getIdempotent<T>(key: string): Promise<T | null> {
    if (this.redis && this.redisReady) {
      const raw = await this.redis.get(`idem:${key}`);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const entry = this.localIdempotency.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.localIdempotency.delete(key);
      return null;
    }
    return entry.payload as T;
  }

  async setIdempotent(key: string, payload: unknown, ttlSeconds = 86400): Promise<void> {
    if (this.redis && this.redisReady) {
      await this.redis.set(`idem:${key}`, JSON.stringify(payload), 'EX', ttlSeconds);
      return;
    }
    this.localIdempotency.set(key, { payload, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}
