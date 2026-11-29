import { Inject, Injectable } from './nest.ts';
import type { C0, C1, C2, C3, C4, C5, C6, C7, C8, C9 } from './cfg.ts';
@Injectable()
export class Mailer {
  constructor(@Inject('C0') private readonly c0: C0, @Inject('C1') private readonly c1: C1, @Inject('C2') private readonly c2: C2, @Inject('C3') private readonly c3: C3, @Inject('C4') private readonly c4: C4, @Inject('C5') private readonly c5: C5, @Inject('C6') private readonly c6: C6, @Inject('C7') private readonly c7: C7, @Inject('C8') private readonly c8: C8, @Inject('C9') private readonly c9: C9) {}
}
