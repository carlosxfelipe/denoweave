/**
 * Built-in DataWeave 2.x standard modules (`dw::*`).
 *
 * Resolved automatically on `import * from dw::core::Strings`,
 * `import camelize from dw::core::Strings`, or `import dw::core::Strings`.
 */
import type { DWFunction, DWObject, Value } from '../evaluator/environment.ts';
import { STRING_FUNCTIONS } from './string.ts';
import { ARRAY_FUNCTIONS } from './array.ts';
import { OBJECT_FUNCTIONS } from './object.ts';

// ── dw::core::Strings ────────────────────────────────────────────────────────

const DW_STRINGS: Record<string, Value> = {
  ...STRING_FUNCTIONS,
  leftPad: STRING_FUNCTIONS.padLeft,
  rightPad: STRING_FUNCTIONS.padRight,

  camelize: ((s: Value): Value => {
    if (typeof s !== 'string') return s;
    const parts = s
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .trim()
      .split(/[\s_-]+/)
      .filter(Boolean);
    if (parts.length === 0) return '';
    return (
      parts[0].toLowerCase() +
      parts
        .slice(1)
        .map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase())
        .join('')
    );
  }) as DWFunction,

  dasherize: ((s: Value): Value => {
    if (typeof s !== 'string') return s;
    return s
      .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
      .replace(/[\s_]+/g, '-')
      .toLowerCase();
  }) as DWFunction,

  underscore: ((s: Value): Value => {
    if (typeof s !== 'string') return s;
    return s
      .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
      .replace(/[\s-]+/g, '_')
      .toLowerCase();
  }) as DWFunction,

  substringBefore: ((s: Value, sep: Value): Value => {
    if (typeof s !== 'string') return s;
    const idx = s.indexOf(String(sep));
    return idx === -1 ? s : s.slice(0, idx);
  }) as DWFunction,

  substringAfter: ((s: Value, sep: Value): Value => {
    if (typeof s !== 'string') return s;
    const needle = String(sep);
    const idx = s.indexOf(needle);
    return idx === -1 ? '' : s.slice(idx + needle.length);
  }) as DWFunction,

  substringBeforeLast: ((s: Value, sep: Value): Value => {
    if (typeof s !== 'string') return s;
    const idx = s.lastIndexOf(String(sep));
    return idx === -1 ? s : s.slice(0, idx);
  }) as DWFunction,

  substringAfterLast: ((s: Value, sep: Value): Value => {
    if (typeof s !== 'string') return s;
    const needle = String(sep);
    const idx = s.lastIndexOf(needle);
    return idx === -1 ? '' : s.slice(idx + needle.length);
  }) as DWFunction,

  unwrap: ((s: Value, wrapper: Value): Value => {
    if (typeof s !== 'string') return s;
    const w = String(wrapper);
    let out = s;
    if (w.length > 0 && out.startsWith(w)) out = out.slice(w.length);
    if (w.length > 0 && out.endsWith(w)) out = out.slice(0, -w.length);
    return out;
  }) as DWFunction,

  wrapWith: ((s: Value, wrapper: Value): Value => {
    if (typeof s !== 'string') return s;
    const w = String(wrapper);
    return `${w}${s}${w}`;
  }) as DWFunction,

  wrapIfMissing: ((s: Value, wrapper: Value): Value => {
    if (typeof s !== 'string') return s;
    const w = String(wrapper);
    let out = s;
    if (!out.startsWith(w)) out = w + out;
    if (!out.endsWith(w)) out = out + w;
    return out;
  }) as DWFunction,

  lines: ((s: Value): Value =>
    typeof s === 'string' ? (s.split(/\r?\n/) as Value[]) : []) as DWFunction,

  words: ((s: Value): Value =>
    typeof s === 'string'
      ? (s.trim().split(/\s+/).filter(Boolean) as Value[])
      : []) as DWFunction,

  countMatches: ((s: Value, sub: Value): Value => {
    if (typeof s !== 'string') return 0;
    const needle = String(sub);
    if (needle.length === 0) return 0;
    return s.split(needle).length - 1;
  }) as DWFunction,

  isAlpha: ((s: Value): Value =>
    typeof s === 'string' && /^[a-zA-Z]+$/.test(s)) as DWFunction,

  isNumeric: ((s: Value): Value =>
    typeof s === 'string' && /^[0-9]+$/.test(s)) as DWFunction,

  isAlphanumeric: ((s: Value): Value =>
    typeof s === 'string' && /^[a-zA-Z0-9]+$/.test(s)) as DWFunction,

  isWhitespace: ((s: Value): Value =>
    typeof s === 'string' && /^\s+$/.test(s)) as DWFunction,

  charCode: ((s: Value): Value =>
    typeof s === 'string' && s.length > 0
      ? s.charCodeAt(0)
      : null) as DWFunction,

  fromCharCode: ((code: Value): Value =>
    String.fromCharCode(Number(code))) as DWFunction,
};

// ── dw::core::Arrays ─────────────────────────────────────────────────────────

const DW_ARRAYS: Record<string, Value> = {
  countBy: ARRAY_FUNCTIONS.countBy,
  divideBy: ARRAY_FUNCTIONS.chunk,
  drop: ARRAY_FUNCTIONS.drop,
  every: ARRAY_FUNCTIONS.every,
  some: ARRAY_FUNCTIONS.some,
  sumBy: ARRAY_FUNCTIONS.sumBy,
  take: ARRAY_FUNCTIONS.take,

  indexOf: ((arr: Value, item: Value): Value =>
    Array.isArray(arr) ? (arr as Value[]).indexOf(item) : -1) as DWFunction,

  slice: ((arr: Value, from: Value, until: Value): Value =>
    Array.isArray(arr)
      ? (arr as Value[]).slice(Number(from), Number(until))
      : []) as DWFunction,

  splitAt: ((arr: Value, index: Value): Value => {
    if (!Array.isArray(arr)) return { l: [], r: [] };
    const idx = Number(index);
    return { l: arr.slice(0, idx), r: arr.slice(idx) };
  }) as DWFunction,

  splitWhere: ((arr: Value, fn: Value): Value => {
    if (!Array.isArray(arr) || typeof fn !== 'function')
      return { l: [], r: [] };
    const f = fn as DWFunction;
    const idx = arr.findIndex((el) => Boolean(f(el)));
    return idx === -1
      ? { l: [...arr], r: [] }
      : { l: arr.slice(0, idx), r: arr.slice(idx) };
  }) as DWFunction,

  takeWhile: ((arr: Value, fn: Value): Value => {
    if (!Array.isArray(arr) || typeof fn !== 'function') return [];
    const f = fn as DWFunction;
    const out: Value[] = [];
    for (const el of arr as Value[]) {
      if (!f(el)) break;
      out.push(el);
    }
    return out;
  }) as DWFunction,

  dropWhile: ((arr: Value, fn: Value): Value => {
    if (!Array.isArray(arr) || typeof fn !== 'function') return [];
    const f = fn as DWFunction;
    let dropping = true;
    const out: Value[] = [];
    for (const el of arr as Value[]) {
      if (dropping && f(el)) continue;
      dropping = false;
      out.push(el);
    }
    return out;
  }) as DWFunction,

  partition: ((arr: Value, fn: Value): Value => {
    if (!Array.isArray(arr) || typeof fn !== 'function') {
      return { success: [], failure: [] };
    }
    const f = fn as DWFunction;
    const success: Value[] = [];
    const failure: Value[] = [];
    for (const el of arr as Value[]) {
      if (f(el)) success.push(el);
      else failure.push(el);
    }
    return { success, failure };
  }) as DWFunction,

  firstWith: ARRAY_FUNCTIONS.find,
};

// ── dw::core::Objects ────────────────────────────────────────────────────────

const DW_OBJECTS: Record<string, Value> = {
  mergeWith: OBJECT_FUNCTIONS.merge,

  keySet: OBJECT_FUNCTIONS.keys,
  nameSet: OBJECT_FUNCTIONS.keys,
  valueSet: OBJECT_FUNCTIONS.values,

  entrySet: ((obj: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
    return Object.entries(obj as DWObject).map(([key, value]) => ({
      key,
      value,
    }));
  }) as DWFunction,

  everyEntry: ((obj: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return true;
    const f = fn as DWFunction;
    return Object.entries(obj as DWObject).every(([k, v]) => Boolean(f(v, k)));
  }) as DWFunction,

  someEntry: ((obj: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    const f = fn as DWFunction;
    return Object.entries(obj as DWObject).some(([k, v]) => Boolean(f(v, k)));
  }) as DWFunction,

  takeWhile: ((obj: Value, fn: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const f = fn as DWFunction;
    const out: DWObject = {};
    for (const [k, v] of Object.entries(obj as DWObject)) {
      if (!f(v, k)) break;
      out[k] = v;
    }
    return out;
  }) as DWFunction,

  divideBy: ((obj: Value, size: Value): Value => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
    const entries = Object.entries(obj as DWObject);
    const s = Math.max(1, Number(size));
    const chunks: Value[] = [];
    for (let i = 0; i < entries.length; i += s) {
      chunks.push(Object.fromEntries(entries.slice(i, i + s)));
    }
    return chunks;
  }) as DWFunction,
};

// ── dw::core::Binaries ───────────────────────────────────────────────────────

const DW_BINARIES: Record<string, Value> = {
  toBase64: ((val: Value): Value => {
    const bytes = new TextEncoder().encode(String(val));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }) as DWFunction,

  fromBase64: ((b64: Value): Value => {
    const bin = atob(String(b64));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }) as DWFunction,

  toHex: ((val: Value): Value => {
    const bytes = new TextEncoder().encode(String(val));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }) as DWFunction,

  fromHex: ((hex: Value): Value => {
    const clean = String(hex).trim();
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return new TextDecoder().decode(bytes);
  }) as DWFunction,
};

// ── dw::core::URL ────────────────────────────────────────────────────────────

const DW_URL: Record<string, Value> = {
  encodeURI: ((s: Value): Value => encodeURI(String(s))) as DWFunction,
  decodeURI: ((s: Value): Value => decodeURI(String(s))) as DWFunction,
  encodeURIComponent: ((s: Value): Value =>
    encodeURIComponent(String(s))) as DWFunction,
  decodeURIComponent: ((s: Value): Value =>
    decodeURIComponent(String(s))) as DWFunction,
};

// ── dw::Crypto ───────────────────────────────────────────────────────────────

function hashString(
  input: string,
  algorithm: 'md5' | 'sha1' | 'sha256' | 'sha512',
): string {
  return new Bun.CryptoHasher(algorithm).update(input).digest('hex');
}

const DW_CRYPTO: Record<string, Value> = {
  MD5: ((s: Value): Value => hashString(String(s), 'md5')) as DWFunction,
  SHA1: ((s: Value): Value => hashString(String(s), 'sha1')) as DWFunction,
  SHA256: ((s: Value): Value => hashString(String(s), 'sha256')) as DWFunction,
  SHA512: ((s: Value): Value => hashString(String(s), 'sha512')) as DWFunction,
  hashWith: ((s: Value, algo: Value): Value => {
    const norm = String(algo)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (
      norm !== 'md5' &&
      norm !== 'sha1' &&
      norm !== 'sha256' &&
      norm !== 'sha512'
    ) {
      throw new Error(`dw::Crypto::hashWith: unsupported algorithm "${algo}"`);
    }
    return hashString(String(s), norm);
  }) as DWFunction,
};

// ── Registry ─────────────────────────────────────────────────────────────────

export const BUILTIN_MODULES: Record<string, Record<string, Value>> = {
  'dw::core::Strings': DW_STRINGS,
  'dw::core::Arrays': DW_ARRAYS,
  'dw::core::Objects': DW_OBJECTS,
  'dw::core::Binaries': DW_BINARIES,
  'dw::core::URL': DW_URL,
  'dw::Crypto': DW_CRYPTO,
};
