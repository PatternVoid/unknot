#!/usr/bin/env node
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const source = new URL('../src/hook.ts', import.meta.url);
const { stopHook } = await import(fs.existsSync(source) ? source.href : new URL('../dist/hook.js', import.meta.url).href);
stopHook(fileURLToPath(new URL('./unknot.mjs', import.meta.url)));
