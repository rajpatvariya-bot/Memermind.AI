import RequestForm from '@/components/RequestForm';
export const metadata = { title: 'Request service' };
export default function Page() {
  return <><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> SERVICE REQUEST</div><h1>Request a service</h1><p>Tell us what you need to connect with available providers.</p></div></div><RequestForm/></>;
}
