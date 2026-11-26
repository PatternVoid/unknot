import { step1, step2, step3, step4, step5, step6 } from '../store/store.ts';
export const total = (n: number) => step6(step5(step4(step3(step2(step1(n))))));
