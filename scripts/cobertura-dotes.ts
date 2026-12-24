// Escribe docs/creador/COBERTURA-DOTES.md: qué hace la app con cada dote y qué queda a mano.
//   npx tsx scripts/cobertura-dotes.ts
import { writeFileSync } from 'node:fs';
import { documentoCobertura } from '../src/domain/coberturaDotesPrueba';

writeFileSync('docs/creador/COBERTURA-DOTES.md', documentoCobertura());
console.log('docs/creador/COBERTURA-DOTES.md');
