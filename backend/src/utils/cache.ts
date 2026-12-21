import Redis from 'ioredis';
import { env } from '../config/env';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class MemoryTtlCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  del(key: string): void {
    this.store.delete(key);
  }

  delPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
  }
}

class HybridCache {
  private readonly memory = new MemoryTtlCache();
  private redis: Redis | null = null;
  private redisReady = false;

  constructor() {
    if (env.REDIS_URL && env.NODE_ENV !== 'test') {
      this.redis = new Redis(env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableReadyCheck: true,
      });

      this.redis.on('ready', () => {
        this.redisReady = true;
      });

      this.redis.on('close', () => {
        this.redisReady = false;
      });

      this.redis.on('error', (err) => {
        this.redisReady = false;
        console.warn('Redis unavailable, using in-memory cache fallback:', err.message);
      });

      this.redis.connect().catch(() => {
        this.redisReady = false;
      });
    }
  }

  getBackendName(): 'redis' | 'memory' {
    return this.redisReady ? 'redis' : 'memory';
  }

  async getJson<T>(key: string): Promise<T | null> {
    if (this.redis && this.redisReady) {
      try {
        const raw = await this.redis.get(key);
        if (!raw) return null;
        return JSON.parse(raw) as T;
      } catch {
        // Fallback to memory
      }
    }
    return this.memory.get<T>(key);
  }

  async setJson<T>(key: string, value: T, ttlMs: number): Promise<void> {
    if (ttlMs <= 0) return;
    if (this.redis && this.redisReady) {
      try {
        await this.redis.set(key, JSON.stringify(value), 'PX', ttlMs);
        return;
      } catch {
        // Fallback to memory
      }
    }
    this.memory.set(key, value, ttlMs);
  }

  async del(key: string): Promise<void> {
    this.memory.del(key);
    if (this.redis && this.redisReady) {
      try {
        await this.redis.del(key);
      } catch {
        // Ignore transient Redis delete error
      }
    }
  }

  async delPrefix(prefix: string): Promise<void> {
    this.memory.delPrefix(prefix);
    if (this.redis && this.redisReady) {
      try {
        const keys = await this.redis.keys(`${prefix}*`);
        if (keys.length > 0) {
          await this.redis.del(...keys);
        }
      } catch {
        // Ignore transient Redis delete error
      }
    }
  }

  clear(): void {
    this.memory.clear();
  }
}

export const appCache = new HybridCache();
