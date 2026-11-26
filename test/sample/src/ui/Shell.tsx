import { Layout } from './Layout.tsx';

export function Shell({ locale, title }: { locale: string; title: string }) {
  return <Layout locale={locale} title={title} />;
}
