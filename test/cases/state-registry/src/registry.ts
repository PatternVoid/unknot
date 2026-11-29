export type Handler = (payload: unknown) => void;
export const handlers: Record<string, Handler> = {};
export const byKey: Record<string, Handler> = {};
