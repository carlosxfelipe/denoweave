import { readFile } from 'node:fs/promises';
import { evaluate } from '@denoweave/evaluator/evaluator.ts';

const inputJson = await readFile(
  new URL('./input.json', import.meta.url),
  'utf8',
);
const transformDwl = await readFile(
  new URL('./transform.dwl', import.meta.url),
  'utf8',
);

try {
  const result = evaluate(transformDwl, {
    payload: JSON.parse(inputJson),
  });

  console.log('--- Date Math Result ---');
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Failed to run transform:', error);
}
