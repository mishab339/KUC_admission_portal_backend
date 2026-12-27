import * as joi from 'joi';

const production = { is: 'production' };
const secret = joi.string().required().when('NODE_ENV', { ...production, then: joi.string().min(32) });
const lifetime = joi.number().integer().positive().required();
const requiredInProduction = joi.when('NODE_ENV', { ...production, then: joi.string().required(), otherwise: joi.string().allow('') });
const publicUrl = joi.string().when('NODE_ENV', { ...production, then: joi.string().uri({ scheme: ['https'] }).required() });
const databaseFlag = joi.string().valid('true', 'false');

export default joi.object({
  NODE_ENV: joi.string().valid('development', 'test', 'production').default('development'),
  PORT: joi.number().port().min(1).default(3000),
  API_PREFIX: joi.string().pattern(/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/).default('api/v1'),
  DB_TYPE: joi.string().valid('mysql').default('mysql'),
  DB_HOST: joi.string().required(),
  DB_NAME: joi.string().required(),
  DB_PORT: joi.number().port().min(1).default(3306),
  DB_USERNAME: joi.string().required(),
  DB_PASSWORD: joi.when('NODE_ENV', { ...production, then: joi.string().required(), otherwise: joi.string().allow('') }),
  DB_SYNC: joi.when('NODE_ENV', { ...production, then: joi.string().valid('false'), otherwise: databaseFlag }),
  DB_POOL_SIZE: joi.number().integer().min(1).max(200).default(15),
  DB_CONNECT_TIMEOUT_MS: joi.number().integer().min(1000).max(60000).default(10000),
  REDIS_HOST: joi.string().when('NODE_ENV', { ...production, then: joi.required() }),
  REDIS_PORT: joi.number().port().min(1).default(6379),
  REDIS_USERNAME: joi.string().allow(''),
  REDIS_PASSWORD: joi.when('NODE_ENV', { ...production, then: joi.string().required(), otherwise: joi.string().allow('') }),
  REDIS_DB: joi.number().integer().min(0).default(0),
  REDIS_TLS: joi.string().valid('true', 'false').default('false'),
  INDEX_COMPUTATION_MODE: joi.string().valid('inline', 'queued').default('queued'),
  JWT_SECRET: secret,
  JWT_REFRESH_SECRET: secret.when('NODE_ENV', { ...production, then: joi.string().invalid(joi.ref('JWT_SECRET')) }),
  JWT_EXPIRES_IN: lifetime,
  JWT_REFRESH_EXPIRES_IN: lifetime,
  JWT_TOKEN_AUDIENCE: joi.string().required(),
  JWT_TOKEN_ISSUER: joi.string().required(),
  BASE_URL: joi.string().when('NODE_ENV', {
    ...production,
    then: joi.string().required().custom((value: string, helpers) => {
      const url = URL.parse(value);
      return url?.protocol === 'https:' && url.origin === value ? value : helpers.error('any.invalid');
    }),
  }),
  FRONTEND_URL: publicUrl,
  MAIL_HOST: requiredInProduction,
  MAIL_PORT: joi.number().port().min(1).default(587),
  MAIL_USER: requiredInProduction,
  MAIL_PASSWORD: requiredInProduction,
  MAIL_FROM: requiredInProduction,
  MAIL_FROM_NAME: requiredInProduction,
  SUPPORT_EMAIL: requiredInProduction,
  DOCUMENT_SIGNING_SECRET: joi.string().when('NODE_ENV', { ...production, then: joi.string().min(32).required() }),
  CORS_ORIGINS: joi.string().when('NODE_ENV', {
    ...production,
    then: joi.string().required().custom((origins: string, helpers) => {
      for (const value of origins.split(',')) {
        const origin = value.trim();
        const url = URL.parse(origin);
        if (!url || url.protocol !== 'https:' || url.origin !== origin || origin.includes('*'))
          return helpers.error('any.invalid');
      }
      return origins;
    }),
  }),
  SWAGGER_ENABLED: joi.when('NODE_ENV', { ...production, then: joi.string().valid('false'), otherwise: databaseFlag }),
});
