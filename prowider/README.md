# Prowider

Prowider is a Next.js App Router workspace for collecting service requests, allocating them to providers and processing signed subscription events. MongoDB is the only persistence layer. The application uses Mongoose and requires a MongoDB replica set or sharded cluster for transactions.

## Local setup

1. Install Node.js 20.19 or newer (Node.js 22 is recommended) and npm.
2. Create a MongoDB Atlas cluster or use a local replica set. A standalone MongoDB server cannot run the transactions used here.
3. Run the following commands from the Prowider directory.

   ```sh
   npm ci
   cp .env.example .env.local
   ```

4. Set `MONGODB_URI`, `TEST_PASSCODE`, `WEBHOOK_SECRET` and `CRON_SECRET` in `.env.local`. Use distinct, long random secrets. The database user needs permission to create collections and indexes and read and write documents.
5. Seed the providers and start the server.

   ```sh
   npm run seed
   npm run dev
   ```

Open `http://localhost:3000/dashboard`. The seed command creates Provider 1 through Provider 8 with quota 10 and count 0. Running it again preserves existing provider settings. Use a fresh database for the initial seed. Collection and index creation happens before requests are served. Existing duplicate data must be resolved before the unique indexes can be built.

For a local single-node replica set, start `mongod --replSet rs0 --bind_ip localhost` with an appropriate data directory, then run `mongosh --eval 'rs.initiate()'` once. Use `mongodb://localhost:27017/prowider?replicaSet=rs0` after the node becomes primary.

## Pages

- `/request-service` accepts requests and displays assignments or the pending reason.
- `/dashboard` displays database-backed provider capacity and paginated, searchable leads. It polls every five seconds.
- `/test-tools` requires the environment passcode. Its controls write real test leads and payments to the connected database. A successful simulation creates a pending payment and processes a signed event; replay uses that same event.
- `/docs/schema`, `/docs/distribution`, `/docs/webhooks` and `/docs/api` explain the data model and interfaces.

## API

All request bodies are JSON. Error responses contain an `error` string.

| Method and path | Input | Result |
| --- | --- | --- |
| POST /api/leads | `name, mobile, city, serviceType, description` | 201 with `id, status, assignedProviders` and a reason when pending. Duplicate mobile and service returns 409. |
| GET /api/providers | Query `search, status, serviceType, page` | Providers, metrics, leads and pagination. Page size is 15. |
| POST /api/subscribe | `providerId` | 201 with `reference, providerId, amount`. Amount is in minor currency units, configured by `SUBSCRIPTION_AMOUNT` (default 1000). |
| POST /api/webhook/payment-success | `eventId, reference, providerId, amount` | 200 with `duplicate`; invalid signatures return 401. |
| GET /api/notifications/retry | `Authorization: Bearer <CRON_SECRET>` | Retries due deliveries when a receiver is configured. |

For webhooks, compute the lowercase hexadecimal HMAC SHA256 of the **exact raw request bytes** using `WEBHOOK_SECRET` and send it in `X-Payment-Signature`. The reference is the pending payment ID returned by subscribe. The provider and amount must match that payment. Verify signatures before parsing JSON. A replay of an accepted event returns 200 without changing the provider.

## Concurrency and delivery

The unique compound index on `(mobile, serviceType)` is the duplicate guard. Mobile formatting is normalized before insertion. Each transaction reads providers, selects mandatory providers and fills remaining slots by lowest count, increments each selected provider with a quota condition, and inserts the lead. MongoDB write conflicts trigger the driver's transaction retry. A duplicate-key error returns 409. Pending leads have no assignments or counter increments. The payment event index is unique for present event IDs. Recording a successful payment and resetting the provider counter happen in one transaction.

Notifications are attempted after the lead transaction commits. Configure `NOTIFICATION_URL` to receive JSON and optionally `NOTIFICATION_TOKEN` for bearer authentication. Without a receiver, delivery records remain pending. Each embedded delivery has a lease and retry time. A receiver should deduplicate the `Idempotency-Key` header because a crash after delivery can cause a repeat. Failed deliveries use exponential backoff, capped at one hour. The retry endpoint processes up to 20 leads per call. The included Vercel cron runs daily; use a more frequent authenticated scheduler or a suitable Vercel plan for faster retries and larger backlogs.

The requested counter resets on a successful subscription event. There is no automatic calendar-month reset. Changing that policy requires an explicit scheduled reset and a defined billing timezone.

## Deploy on Vercel

1. Import the repository into Vercel and set the project **Root Directory** to `prowider`. Select the Next.js framework preset.
2. Add the environment variables from `.env.example` in the Vercel project settings. Use a MongoDB Atlas connection string with a database name. Configure Atlas network access for your deployment and restrict database credentials to the intended database.
3. Deploy. Vercel runs `npm run build`. Seed the production database once by running `npm run seed` locally with the production URI supplied securely in the environment. Do not commit secrets.
4. Configure the payment sender to sign and send the documented webhook. If notifications are needed, configure an HTTPS receiver and monitor the cron and pending deliveries. The included daily cron uses `CRON_SECRET` automatically on Vercel.
5. Verify a request, a duplicate submission, and a signed payment replay against a staging database before opening production traffic.

The dashboard and subscription endpoint are public as specified. Before exposing real customer data, put the dashboard and its API behind staff authentication, authorize subscription creation, and add rate limiting to public forms and passcode login using a shared edge or gateway service. Test tools use an HTTP-only, signed, eight-hour cookie. Use strong passcodes and a separate staging database for simulations.

## Verification

```sh
npm test
npm run build
```

Unit tests run without MongoDB. To run the concurrency integration test, set `TEST_MONGODB_URI` to a replica-set URI and run `npm test`. The test creates and drops a randomly named test database, so use a test cluster with permission to create and drop databases. It checks 20 simultaneous submissions, 20 duplicate submissions, quota/counter consistency and concurrent webhook replays. The integration test is skipped when the variable is absent.
