import type { Value } from '../evaluator/environment.ts';

/** Parse a YAML string into a runtime Value using Bun's built-in YAML parser. */
export function parseYAML(input: string): Value {
  return Bun.YAML.parse(input) as Value;
}

/** Serialize a runtime Value to a YAML string using Bun's built-in YAML serializer. */
export function toYAML(value: Value): string {
  return Bun.YAML.stringify(value, null, 2);
}
