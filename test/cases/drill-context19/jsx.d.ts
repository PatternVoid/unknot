declare namespace JSX { interface IntrinsicElements { [name: string]: any } interface IntrinsicAttributes { key?: string } interface ElementChildrenAttribute { children: {} } }
declare module 'react' { export function createContext<T>(v: T): (p: { value: T; children?: unknown }) => unknown; }
