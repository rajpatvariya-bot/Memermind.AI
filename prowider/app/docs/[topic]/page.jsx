import Link from 'next/link';
import { notFound } from 'next/navigation';
const topics = {
  schema: {
    title: 'Database schema', intro: 'Prowider stores all persistent application data in three MongoDB collections.',
    sections: [
      ['Providers', 'Each provider has a unique name, an active flag, monthlyQuota (default 10), and leadsThisMonth (default 0). The seed command creates Provider 1 through Provider 8 without overwriting existing settings.'],
      ['Leads', 'A lead stores name, mobile, city, serviceType, description, assignedProviders, status and createdAt. Pending leads also include a reason. The unique index on mobile and serviceType rejects duplicate submissions. Notification delivery state is embedded in the lead.'],
      ['Payments', 'A payment stores providerId, amount in minor units, signature, eventId and createdAt. Its status starts as pending and changes to succeeded when a matching signed event is accepted. A partial unique index covers eventId when present.']
    ]
  },
  distribution: {
    title: 'Distribution & concurrency', intro: 'Each assigned lead goes to three distinct providers within their available quota.',
    sections: [
      ['Mandatory providers', 'Service 1 requires Provider 1. Service 2 requires Provider 5. Service 3 requires Provider 1 and Provider 4. If a required provider is missing, inactive or at quota, the lead is saved as pending with the cause.'],
      ['Fair allocation', 'Remaining slots are filled from active providers below quota, ordered by leadsThisMonth, then name and ID for stable ties. If fewer than three can be selected, the lead is pending and no counters change.'],
      ['Concurrent requests', 'A MongoDB transaction reads the provider snapshot, conditionally increments each selected counter and inserts the lead. Competing writes produce transaction conflicts that the MongoDB driver retries. The compound unique index rejects duplicate mobile and service pairs with HTTP 409. A failed transaction rolls back all its writes.'],
      ['Notifications', 'Delivery is attempted after commit. Each lead contains durable delivery state, a lease and retry timing. The retry endpoint resumes failed or interrupted deliveries. Receivers should deduplicate using the idempotency key.']
    ]
  },
  webhooks: {
    title: 'Webhook security', intro: 'Payment events are authenticated using HMAC SHA256 over the exact request bytes.',
    sections: [
      ['Signature validation', 'Send the lowercase hexadecimal HMAC in X-Payment-Signature. The server uses WEBHOOK_SECRET and a constant-time comparison. Invalid signatures return 401 before the body is parsed.'],
      ['Payment matching', 'The event must include eventId, reference, providerId and amount. The reference identifies a pending subscription payment. The provider and amount must match the stored payment.'],
      ['Duplicate protection', 'The unique eventId index prevents repeated processing. In one transaction the server records the event and resets the provider counter. A replay returns 200 with duplicate true and leaves the counter unchanged.']
    ]
  },
  api: {
    title: 'API reference', intro: 'The application exposes JSON endpoints under /api.',
    sections: [
      ['POST /api/leads', 'Send name, mobile, city, serviceType (1–3) and description. Returns 201 with id, status and assignedProviders, or a pending reason. A duplicate returns 409.'],
      ['GET /api/providers', 'Returns providers, metrics, leads and pagination. Optional query parameters are search, status, serviceType and page. Search matches name or mobile.'],
      ['POST /api/subscribe', 'Send providerId. Returns 201 with reference, providerId and amount. This creates a pending payment.'],
      ['POST /api/webhook/payment-success', 'Send eventId, reference, providerId and amount with X-Payment-Signature. Returns 200 for accepted and repeated events, or 401 for invalid signatures.'],
      ['GET /api/notifications/retry', 'Requires Authorization: Bearer followed by CRON_SECRET. Retries due notification deliveries when NOTIFICATION_URL is configured.']
    ]
  }
};
export default async function Page({ params }) {
  const { topic } = await params;
  if (!Object.hasOwn(topics, topic)) notFound();
  const doc = topics[topic];
  return <><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> DOCUMENTATION</div><h1>{doc.title}</h1><p>{doc.intro}</p></div></div>
    <div className="doc-nav">{Object.entries(topics).map(([key, value]) => <Link className={key === topic ? 'active' : ''} href={'/docs/' + key} key={key}>{value.title}</Link>)}</div>
    <article className="panel doc-body">{doc.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}</article></>;
}
