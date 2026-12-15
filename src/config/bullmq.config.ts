import { registerAs } from '@nestjs/config';

export default registerAs('bullmq', () => ({
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT || 6379),
    username: process.env.REDIS_USERNAME || undefined,
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number(process.env.REDIS_DB || 0),
    maxRetriesPerRequest: null,

    ...(process.env.REDIS_TLS === 'true'
      ? { tls: {} }
      : {}),
  },
}));