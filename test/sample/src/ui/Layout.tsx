import { Panel } from './Panel.tsx';

export const Layout = ({ locale, title }: { locale: string; title: string }) => (
  <section>
    <h1>{title}</h1>
    <Panel lang={locale} />
  </section>
);
