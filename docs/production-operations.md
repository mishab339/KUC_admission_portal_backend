# UG production operations

## Prepare the server

1. Use Node 22.19 or a compatible newer Node 22 release. Build from the repository root with npm ci followed by npm run build. Check for dist/main.js, dist/worker.js and dist/modules/mail/templates. Keep the project root as the working directory.
2. Supply production variables to both processes through the service manager, or copy .env.production.example to .env.production.local outside version control. Restrict the file to the service account. Replace all examples and empty credentials. Never put backend secrets in Vite settings.
3. BASE_URL is the external API origin without a trailing slash. API_PREFIX defaults to api/v1. FRONTEND_URL is the student-facing site. CORS_ORIGINS must list exact HTTPS origins separated by commas, without paths or trailing slashes. Route /api/v1 and /socket.io through the HTTPS proxy, including WebSocket upgrades. If the admin frontend uses its same-origin default, forward /api/v1 on the admin site too.
4. Supply independent random JWT secrets and a document signing key of at least 32 characters each. Expiries are seconds. For an existing installation preserve the key used for issued documents or old QR signatures may fail. Keep Swagger and DB_SYNC disabled. AI keys are optional for startup and required by their respective AI features.
5. Use a pre-provisioned MySQL database with the reviewed schema. Startup never runs migrations. Budget DB_POOL_SIZE per process, including each replica. The example uses up to 30 pooled connections across one API and one worker. Keep MySQL on a protected network. Configure SMTP with verified TLS. Use dedicated persistent Redis with authentication, TLS where configured and noeviction. Both processes need identical Redis settings. Worker monitoring uses Redis CLIENT LIST through BullMQ.
6. Persist uploads and the service account's .ku-admission-backups directory on protected storage. Install mysqldump for backups. SQL backups do not include uploads. Never expose the entire uploads directory in the reverse proxy. Only announcements, flash-news and notice are public in production. Verify private document access in each client before launch.

## Start and stop

Start npm run start:worker:prod and npm run start:prod as separate supervised services. Alternatively, with PM2 installed, use pm2 start ecosystem.config.cjs from the project root. Do not combine these two methods. The example starts one API and one worker with automatic restarts. Keep a single API instance while captcha state is in memory.

The API queues work. The worker processes allotment, rank generation and queued index calculations. Run the worker even if INDEX_COMPUTATION_MODE is inline. A stopped worker can leave queued work pending. Use the same release for both processes. Schedule restarts outside active allotments, drain traffic and let jobs finish. Send SIGTERM or SIGINT and allow more time than the longest job before forced termination. The example supervisor allows ten minutes. Recheck both services after restarting.

## Health monitoring

Probe these public GET endpoints with a five-second client timeout. Healthy probes return HTTP 200 with status ok. Dependency failures return HTTP 503 without credentials or connection details.

| Endpoint | Checks | Response to failure |
| --- | --- | --- |
| /api/v1/health/live | HTTP process | Restart only after repeated liveness failures |
| /api/v1/health/ready | MySQL query and Redis ping | Remove from traffic and check connectivity |
| /api/v1/health/workers | Active unpaused general ranking, allotment and queued index consumers | Check worker service, Redis permissions and paused queues |

Use a 30-second interval and alert after repeated failures. Worker presence does not prove job success. Review job failures in the existing admin screens. A green readiness check does not verify schema compatibility, mail delivery, file permissions or backup restoration. Validate those in staging before admitting students.
