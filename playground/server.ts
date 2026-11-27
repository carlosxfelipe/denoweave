/**
 * DenoWeave Playground — HTTP Backend
 *
 * Run: bun run playground/server.ts
 */

import { readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import {
  evaluate,
  splitMultiOutputScript,
} from '@denoweave/evaluator/evaluator.ts';
import type { Value } from '@denoweave/evaluator/environment.ts';
import { type Format, parse, serialize } from '@denoweave/adapters/index.ts';
import { parseXLSX, toXLSX } from '@denoweave/adapters/xlsx.ts';
import { format } from '@denoweave/formatter/fmt.ts';

const PORT = 8787;
const TIMEOUT_MS = 5_000;
const PLAYGROUND_DIR = new URL('.', import.meta.url);

// ── CORS helpers ───────────────────────────────────────────────────────────────

function corsHeaders(): HeadersInit {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  });
}

// ── Output format detection ────────────────────────────────────────────────────

const OUTPUT_FORMAT_PATTERNS: Array<[RegExp, string]> = [
  [/output\s+application\/json/i, 'json'],
  [/output\s+application\/xml/i, 'xml'],
  [/output\s+text\/xml/i, 'xml'],
  [/output\s+application\/csv/i, 'csv'],
  [/output\s+text\/csv/i, 'csv'],
  [/output\s+application\/yaml/i, 'yaml'],
  [/output\s+text\/yaml/i, 'yaml'],
  [/output\s+text\/plain/i, 'text'],
  [/output\s+application\/ndjson/i, 'ndjson'],
  [/output\s+application\/x-ndjson/i, 'ndjson'],
  [/output\s+application\/x-www-form-urlencoded/i, 'urlencoded'],
  [/output\s+multipart\/form-data/i, 'multipart'],
  [/output\s+application\/dw/i, 'dw'],
  [
    /output\s+application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/i,
    'xlsx',
  ],
  [/output\s+application\/xlsx/i, 'xlsx'],
];

function detectOutputFormat(code: string): string {
  for (const [pattern, fmt] of OUTPUT_FORMAT_PATTERNS) {
    if (pattern.test(code)) return fmt;
  }
  return 'json';
}

// ── Evaluate handler ───────────────────────────────────────────────────────────

async function handleEvaluate(req: Request): Promise<Response> {
  let body: {
    code?: string;
    payloadText?: string;
    payloadFormat?: string;
    payloadBase64?: string; // for binary formats (xlsx)
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const {
    code = '',
    payloadText = 'null',
    payloadFormat = 'json',
    payloadBase64,
  } = body;

  if (typeof code !== 'string' || code.trim() === '') {
    return json(
      {
        error: 'Field "code" is required and must be a non-empty string',
      },
      400,
    );
  }

  // ── Parse payload ────────────────────────────────────────────────────────────
  let payloadValue: Value = null;
  const fmt = payloadFormat.toLowerCase();

  if (fmt === 'xlsx') {
    // XLSX: payload arrives as base64
    if (payloadBase64) {
      try {
        const binaryStr = atob(payloadBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
        payloadValue = await parseXLSX(bytes);
      } catch (e) {
        return json(
          {
            error: `Failed to parse XLSX payload: ${(e as Error).message}`,
          },
          400,
        );
      }
    }
  } else if (payloadText.trim() !== 'null' && payloadText.trim() !== '') {
    try {
      payloadValue = parse(payloadText, fmt as Format);
    } catch (e) {
      return json(
        {
          error: `Failed to parse payload as ${fmt}: ${(e as Error).message}`,
        },
        400,
      );
    }
  }

  // ── Split into output blocks (multi-output support) ─────────────────────────
  const blocks = splitMultiOutputScript(code);
  const isMultiOutput = blocks.length > 1;

  const moduleResolver = (moduleName: string) => {
    const relPath = moduleName.replace(/::/g, '/') + '.dwl';
    const pathsToTry = [relPath, `examples/modules/${relPath}`];
    for (const p of pathsToTry) {
      try {
        return readFileSync(p, 'utf8');
      } catch {
        // ignore
      }
    }
    throw new Error(`Could not resolve module: ${moduleName}`);
  };

  // ── Evaluate each block ───────────────────────────────────────────────────────
  const parts: string[] = [];

  for (const block of blocks) {
    let result: Value;

    try {
      const evaluatePromise = new Promise<Value>((resolve, reject) => {
        try {
          resolve(
            evaluate(
              block.source,
              { payload: payloadValue },
              {
                moduleResolver,
              },
            ),
          );
        } catch (e) {
          reject(e);
        }
      });

      const timeout = new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Execution timed out (5s limit)')),
          TIMEOUT_MS,
        ),
      );

      result = await Promise.race([evaluatePromise, timeout]);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return json({ error: message }, 422);
    }

    // ── Serialize this block ────────────────────────────────────────────────────
    const outputFormat = block.format as Format;

    if (outputFormat === 'xlsx') {
      try {
        const xlsxBytes = await toXLSX(result);
        const base64 = btoa(String.fromCharCode(...xlsxBytes));
        return json({ result: base64, format: 'xlsx', binary: true });
      } catch (err) {
        return json(
          {
            error: `Failed to serialize as XLSX: ${(err as Error).message}`,
          },
          422,
        );
      }
    }

    let serialized = '';
    try {
      serialized = serialize(result, outputFormat, { indent: 2 });
    } catch (_err) {
      serialized = JSON.stringify(result, null, 2);
    }

    if (isMultiOutput) {
      parts.push(
        `// ── output ${outputFormat.toUpperCase()} ──\n${serialized}`,
      );
    } else {
      parts.push(serialized);
    }
  }

  const finalOutput = parts.join('\n\n');
  const finalFormat = isMultiOutput ? 'text' : (blocks[0].format as Format);
  return json({ result: finalOutput, format: finalFormat });
}

// ── Format handler ─────────────────────────────────────────────────────────────

async function handleFormat(req: Request): Promise<Response> {
  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const { code = '' } = body;

  if (typeof code !== 'string') {
    return json(
      {
        error: 'Field "code" is required and must be a string',
      },
      400,
    );
  }

  try {
    const formatted = format(code);
    return json({ result: formatted });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return json({ error: message }, 422);
  }
}

// ── Static file handler ────────────────────────────────────────────────────────

async function handleStatic(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const pathname = url.pathname === '/' ? '/index.html' : url.pathname;

  // Security: prevent path traversal
  if (pathname.includes('..')) {
    return new Response('Forbidden', { status: 403 });
  }

  // Ignore favicon to prevent 404s in the browser console
  if (pathname === '/favicon.ico') {
    return new Response(null, { status: 204 });
  }

  const filePath = new URL('.' + pathname, PLAYGROUND_DIR);

  try {
    const content = await readFile(filePath);
    const ext = pathname.split('.').pop() ?? '';
    const mimeTypes: Record<string, string> = {
      html: 'text/html; charset=utf-8',
      js: 'application/javascript',
      css: 'text/css',
      json: 'application/json',
      svg: 'image/svg+xml',
    };
    return new Response(new Uint8Array(content), {
      headers: {
        'Content-Type': mimeTypes[ext] ?? 'application/octet-stream',
        ...corsHeaders(),
      },
    });
  } catch {
    return new Response('Not Found', { status: 404 });
  }
}

async function handleExamples(_req: Request): Promise<Response> {
  const examplesDir = new URL('../examples/', import.meta.url);
  const examples: Record<
    string,
    { script: string; payload: string; payloadFormat: string }
  > = {};

  try {
    // Binary / infra examples that don't work in the browser playground
    const ignoreList = [
      'connectors',
      'pipeline',
      'http-server',
      'scratch',
      'xlsx-to-json', // binary input — requires a real .xlsx file
    ];

    for (const entry of await readdir(examplesDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !ignoreList.includes(entry.name)) {
        const examplePath = new URL(`${entry.name}/`, examplesDir);
        let script = '';
        let payload = 'null';
        let payloadFormat = 'json';

        // Load script (transform.dwl preferred, main.dwl as fallback)
        try {
          script = await readFile(
            new URL('transform.dwl', examplePath),
            'utf8',
          );
        } catch {
          try {
            script = await readFile(new URL('main.dwl', examplePath), 'utf8');
          } catch {
            continue; // skip if no script found
          }
        }

        // Load payload — probe for each supported format in priority order
        const inputCandidates: Array<[string, string]> = [
          ['input.json', 'json'],
          ['input.csv', 'csv'],
          ['input.xml', 'xml'],
          ['input.yaml', 'yaml'],
          ['input.ndjson', 'ndjson'],
          ['input.txt', 'text'],
          ['input.urlencoded', 'urlencoded'],
          ['input.multipart', 'multipart'],
        ];

        for (const [filename, fmt] of inputCandidates) {
          try {
            payload = await readFile(new URL(filename, examplePath), 'utf8');
            payloadFormat = fmt;
            break;
          } catch {
            // try next candidate
          }
        }

        examples[entry.name] = { script, payload, payloadFormat };
      }
    }
    return json(examples);
  } catch (_err) {
    return json({ error: 'Failed to read examples' }, 500);
  }
}

// ── Main router ────────────────────────────────────────────────────────────────

const server = Bun.serve({
  port: PORT,
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    // CORS preflight
    if (req.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === '/evaluate' && req.method === 'POST') {
      return await handleEvaluate(req);
    }

    if (url.pathname === '/format' && req.method === 'POST') {
      return await handleFormat(req);
    }

    if (url.pathname === '/examples' && req.method === 'GET') {
      return await handleExamples(req);
    }

    return await handleStatic(req);
  },
});

console.log(
  `\n⚡ DenoWeave Playground running at http://localhost:${server.port}\n`,
);
