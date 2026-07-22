import * as joi from 'joi';

export default joi.object({
  NODE_ENV: joi
    .string()
    .valid('development', 'test', 'production')
    .default('development'),
  DB_PORT: joi.number().port().default(3306),
  DB_PASSWORD: joi.string().allow(""),
  DB_USERNAME: joi.string().required(),
  DB_NAME: joi.string().required(),
  DB_HOST: joi.string().required(),
  DB_TYPE: joi.string().valid('mysql', 'postgres').required().default('mysql'),
  JWT_SECRET: joi.string().required(),
  JWT_EXPIRES_IN: joi.number().required(),
  JWT_REFRESH_SECRET:joi.string().required(),
  JWT_REFRESH_EXPIRES_IN: joi.number().required(),
  JWT_TOKEN_AUDIENCE: joi.string().required(),
  JWT_TOKEN_ISSUER: joi.string().required(),
  ADMIN_EMAIL: joi.string().email().required(),
  ADMIN_PASSWORD: joi.string().min(8).required(),
  GEMINI_API:joi.string().required(),
  FRONTEND_URL:joi.string()
});
