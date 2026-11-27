import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { evaluate } from '@denoweave/evaluator/evaluator.ts';

const transformDwl = await readFile(
  new URL('./main.dwl', import.meta.url),
  'utf8',
);

try {
  const result = evaluate(
    transformDwl,
    {},
    {
      // Provide a basic resolver that maps module paths (e.g. custom::math -> ./custom/math.dwl)
      moduleResolver: (moduleName: string) => {
        const path = new URL(
          `./${moduleName.replace(/::/g, '/')}.dwl`,
          import.meta.url,
        );
        return readFileSync(path, 'utf8');
      },
    },
  );

  console.log('--- Modules Result ---');
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error('Failed to run transform:', error);
}
