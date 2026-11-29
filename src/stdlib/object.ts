import type { DWFunction, DWObject, Value } from '../evaluator/environment.ts';

export const OBJECT_FUNCTIONS: Record<string, Value> = {
  keys: ((obj: Value): Value => {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      return Object.keys(obj as DWObject);
    }
    return [];
  }) as DWFunction,

  values: ((obj: Value): Value => {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      return Object.values(obj as DWObject) as Value[];
    }
    return [];
  }) as DWFunction,

  entries: ((obj: Value): Value => {
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      return Object.entries(obj as DWObject).map(([k, v]) => [k, v] as Value[]);
    }
    return [];
  }) as DWFunction,

  fromEntries: ((entries: Value): Value => {
    if (!Array.isArray(entries)) return {};
    const result: DWObject = {};
    for (const pair of entries as Value[]) {
      if (Array.isArray(pair) && pair.length >= 2) {
        result[String(pair[0])] = pair[1];
      }
    }
    return result;
  }) as DWFunction,

  merge: ((obj1: Value, obj2: Value): Value => {
    const a =
      obj1 && typeof obj1 === 'object' && !Array.isArray(obj1)
        ? (obj1 as DWObject)
        : {};
    const b =
      obj2 && typeof obj2 === 'object' && !Array.isArray(obj2)
        ? (obj2 as DWObject)
        : {};
    return { ...a, ...b };
  }) as DWFunction,

  deepMerge: ((obj1: Value, obj2: Value): Value => {
    function deep(a: DWObject, b: DWObject): DWObject {
      const result = { ...a };
      for (const [k, v] of Object.entries(b)) {
        if (
          v &&
          typeof v === 'object' &&
          !Array.isArray(v) &&
          result[k] &&
          typeof result[k] === 'object' &&
          !Array.isArray(result[k])
        ) {
          result[k] = deep(result[k] as DWObject, v as DWObject);
        } else {
          result[k] = v;
        }
      }
      return result;
    }
    const a =
      obj1 && typeof obj1 === 'object' && !Array.isArray(obj1)
        ? (obj1 as DWObject)
        : {};
    const b =
      obj2 && typeof obj2 === 'object' && !Array.isArray(obj2)
        ? (obj2 as DWObject)
        : {};
    return deep(a, b);
  }) as DWFunction,

  mapObject: ((obj: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const f = fn as DWFunction;
    const result: DWObject = {};
    let idx = 0;
    for (const [k, v] of Object.entries(obj as DWObject)) {
      const mapped = f(v, k, idx++);
      if (mapped && typeof mapped === 'object' && !Array.isArray(mapped)) {
        for (const [mk, mv] of Object.entries(mapped as DWObject)) {
          result[mk] = mv;
        }
      } else if (mapped !== null && mapped !== undefined) {
        throw new TypeError(
          `mapObject: mapper must return an Object, got ${typeof mapped}`,
        );
      }
    }
    return result;
  }) as DWFunction,

  filterObject: ((obj: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const f = fn as DWFunction;
    const result: DWObject = {};
    let idx = 0;
    for (const [k, v] of Object.entries(obj as DWObject)) {
      if (f(v, k, idx++)) result[k] = v;
    }
    return result;
  }) as DWFunction,

  pick: ((obj: Value, keys: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const ks = (Array.isArray(keys) ? keys : [keys]).map(String);
    const result: DWObject = {};
    for (const k of ks) result[k] = (obj as DWObject)[k] ?? null;
    return result;
  }) as DWFunction,

  omit: ((obj: Value, keys: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const ks = new Set((Array.isArray(keys) ? keys : [keys]).map(String));
    const result: DWObject = {};
    for (const [k, v] of Object.entries(obj as DWObject)) {
      if (!ks.has(k)) result[k] = v;
    }
    return result;
  }) as DWFunction,

  has: ((obj: Value, key: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    return Object.prototype.hasOwnProperty.call(obj, String(key));
  }) as DWFunction,

  invert: ((obj: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const result: DWObject = {};
    for (const [k, v] of Object.entries(obj as DWObject)) result[String(v)] = k;
    return result;
  }) as DWFunction,

  update: ((obj: Value, path: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    if (typeof fn !== 'function') return obj;

    const pathKeys = Array.isArray(path)
      ? path.map(String)
      : String(path).split('.');

    if (pathKeys.length === 0) return obj;

    const f = fn as DWFunction;

    const cloneAndSet = (
      current: Value,
      keys: string[],
      idx: number,
    ): Value => {
      if (idx === keys.length) {
        return f(current);
      }
      const key = keys[idx];
      const isObj =
        current && typeof current === 'object' && !Array.isArray(current);

      const cloned = (
        isObj ? { ...(current as Record<string, Value>) } : {}
      ) as Record<string, Value>;
      cloned[key] = cloneAndSet(
        isObj ? (current as Record<string, Value>)[key] : undefined,
        keys,
        idx + 1,
      );
      return cloned;
    };

    return cloneAndSet(obj, pathKeys, 0);
  }) as DWFunction,
};
