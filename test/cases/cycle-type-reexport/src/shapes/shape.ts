import { area } from './index';
export interface Shape {
  w: number;
  h: number;
}
export const describe = (s: Shape) => `shape of ${area(s)}`;
