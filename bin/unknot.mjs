#!/usr/bin/env node
import fs from 'node:fs';
const source = new URL('../src/cli.ts', import.meta.url);
const { main } = await import(fs.existsSync(source) ? source.href : new URL('../dist/cli.js', import.meta.url).href);
process.exitCode = main();
