import { api } from './api.ts';
export const login = (t: string) => {
  api.defaults.headers.common.Authorization = `Bearer ${t}`;
};
