const { a } = await import('@/a/a');
(globalThis as any).x = a;
