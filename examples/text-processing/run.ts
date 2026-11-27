import { readFileSync, writeFileSync } from 'node:fs';
import { evaluate } from '@denoweave/evaluator/evaluator.ts';
import { parse, serialize } from '@denoweave/adapters/index.ts';

try {
  const scriptPath = new URL('./transform.dwl', import.meta.url);
  const payloadPath = new URL('./input.txt', import.meta.url);

  const script = readFileSync(scriptPath, 'utf8');
  const rawText = readFileSync(payloadPath, 'utf8');

  // Payload is a raw string — the DWL script handles parsing
  const payload = parse(rawText, 'text');

  const result = evaluate(script, { payload });

  const outputJson = serialize(result, 'json', { indent: 2 });
  console.log(outputJson);

  const answer = prompt('\nDo you want to generate the output file? (y/n):');
  if (answer && ['y', 'yes'].includes(answer.trim().toLowerCase())) {
    const outputPath = new URL('./output.json', import.meta.url);
    writeFileSync(outputPath, outputJson, 'utf8');
    console.log(
      `Output file successfully generated at: ${outputPath.pathname}`,
    );
  }
} catch (error) {
  console.error('Error executing the script:', error);
}
