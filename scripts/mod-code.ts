// Changes the moderator code: bun scripts/mod-code.ts <14 digits>, then paste what it prints into LOCK in src/lib/mod.ts
import { CODE_LENGTH, keyOf } from '../src/lib/mod'

const code = process.argv[2] ?? ''
if (!/^\d+$/.test(code) || code.length !== CODE_LENGTH) { console.error(`That has to be ${CODE_LENGTH} digits.`); process.exit(1) }
console.log(await keyOf(code))
