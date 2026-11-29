import { handlers, byKey } from './registry.ts';
handlers.deleted = () => undefined;
byKey['deleted'] = () => undefined;
