import { readFileSync, writeFileSync } from 'node:fs';
import { evaluate } from '@denoweave/evaluator/evaluator.ts';
import { parse, serialize } from '@denoweave/adapters/index.ts';

try {
  const scriptPath = new URL('./transform.dwl', import.meta.url);
  const payloadPath = new URL('./input.urlencoded', import.meta.url);

  const script = readFileSync(scriptPath, 'utf8');
  const rawForm = readFileSync(payloadPath, 'utf8');

  // Parse application/x-www-form-urlencoded — uses native URLSearchParams
  const payload = parse(rawForm, 'urlencoded');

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
