import './globals.css';
import Shell from '@/components/Shell';
export const metadata = {
  title: { default: 'Prowider · Marketplace workspace', template: '%s · Prowider' },
  description: 'Service marketplace lead distribution workspace'
};
export default function RootLayout({ children }) {
  return <html lang="en"><body><Shell>{children}</Shell></body></html>;
}
