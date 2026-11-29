import { handlers, byKey } from './registry.ts';
handlers.created = () => undefined;
byKey['created'] = () => undefined;
