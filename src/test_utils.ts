/**
 * Test and assertion helpers backed by `bun:test` and `node:assert/strict`.
 */

import { test as bunTest } from 'bun:test';
import assert from 'node:assert/strict';

export function test(name: string, fn: () => void | Promise<void>): void {
  bunTest(name, fn);
}

export function assertEquals<T>(
  actual: T,
  expected: T,
  message?: string,
): void {
  assert.deepStrictEqual(actual, expected, message);
}

export function assertMatch(
  actual: string,
  expected: RegExp,
  message?: string,
): void {
  assert.match(actual, expected, message);
}

export function assertThrows<E extends Error = Error>(
  fn: () => unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errorClass?: new (...args: any[]) => E,
  msgIncludes?: string,
): E {
  let caught: unknown;
  let threw = false;

  try {
    fn();
  } catch (err) {
    threw = true;
    caught = err;
  }

  if (!threw) {
    assert.fail('Expected function to throw.');
  }

  if (errorClass && !(caught instanceof errorClass)) {
    assert.fail(
      `Expected error to be instance of ${errorClass.name}, got ${
        caught instanceof Error ? caught.constructor.name : typeof caught
      }`,
    );
  }

  if (msgIncludes !== undefined) {
    const message = caught instanceof Error ? caught.message : String(caught);
    if (!message.includes(msgIncludes)) {
      assert.fail(
        `Expected error message "${message}" to include "${msgIncludes}"`,
      );
    }
  }

  return caught as E;
}
