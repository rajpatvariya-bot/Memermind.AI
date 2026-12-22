import { cookies } from 'next/headers';
import { cookieName, validToken } from '@/lib/auth.mjs';
import TestTools from '@/components/TestTools';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Test tools' };
export default async function Page() {
  const jar = await cookies();
  return <><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> SANDBOX UTILITIES</div><h1>Test tools</h1><p>Exercise lead distribution and payment webhook behavior.</p></div></div>
    <TestTools authenticated={validToken(jar.get(cookieName)?.value)}/></>;
}
