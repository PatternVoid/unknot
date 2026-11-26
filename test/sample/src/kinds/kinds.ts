import { listen } from '../socket/socket.ts';
export const KIND = 'tcp';
export const open = () => listen(1);
