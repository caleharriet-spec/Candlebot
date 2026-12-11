import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGameSetup } from '../validation.js';
const check = (content, games = {}) => validateGameSetup({content}, games);
test('missing arguments rejected', () => assert.equal(check('.startgame').valid, false));
test('valid mentions accepted', () => assert.equal(check('.startgame <@1> <@2> <@3>').valid, true));
test('duplicate player rejected', () => assert.equal(check('.startgame 1 2 2').valid, false));
test('existing player rejected', () => assert.equal(check('.startgame 1 2', {a:{players:{2:{}}}}).valid, false));
test('GM cannot also play', () => assert.equal(check('.startgame 1 1').valid, false));
