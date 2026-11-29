import { api } from './api.ts';
export const logout = () => {
  delete api.defaults.headers.common.Authorization;
};
