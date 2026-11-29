declare namespace JSX { interface IntrinsicElements { [name: string]: any } interface IntrinsicAttributes { key?: string } interface ElementChildrenAttribute { children: {} } }
declare module 'react' { export function useState<T>(v: T): [T, (v: T) => void]; export function memo<T>(c: T): T; }
