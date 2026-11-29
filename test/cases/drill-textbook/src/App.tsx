import { useState } from 'react';
import { Layout } from './Layout';
export function App() {
  const [user] = useState({ name: 'Ann' });
  return <Layout user={user} />;
}
