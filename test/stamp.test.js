import test from 'node:test';
import assert from 'node:assert/strict';
import { stamped } from '../scripts/stamp.js';

test('index.html の版の印が js・css・lang の中身と合っている（ずれたら npm run stamp）', () => { const { html, next } = stamped(); assert.equal(html, next); });
