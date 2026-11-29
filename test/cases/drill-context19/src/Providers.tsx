import { ThemeContext } from './theme';
export function Providers({ theme, children }: { theme: string; children?: unknown }) {
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}
