import test from 'node:test';
import assert from 'node:assert/strict';
import { parse } from 'acorn';
import { extractAssignedFunctions } from '../utils/assignments.js';

const lefts = (code) => extractAssignedFunctions(code).map((o) => o.left);

test('finds property assignments and skips plain variables', () => {
    const out = extractAssignedFunctions('function(a){ this.x = a; var f; f = 2; var g = 3, h = 4; this.k = function(){ return 1 }; }');
    assert.deepEqual(out.map((o) => o.left), ['this.x', 'this.k']);
    assert.equal(out[1].rhs, 'function(){ return 1 }');
});

test('ends the right-hand side at a comma, semicolon or closing bracket outside nested brackets', () => {
    const out = extractAssignedFunctions('function(){ this.a = f(1, 2), this.b = [1, 2]; (this.c = { k: 1, j: 2 }) }');
    assert.deepEqual(out.map((o) => [o.left, o.rhs]), [['this.a', 'f(1, 2)'], ['this.b', '[1, 2]'], ['this.c', '{ k: 1, j: 2 }']]);
});

test('keeps an immediately invoked function whole and drops wrapping parentheses', () => {
    const out = extractAssignedFunctions('function(){ this.a = (function(){ return 2 })(); this.b = (1, 2) }');
    assert.equal(out[0].rhs, '(function(){ return 2 })()');
    assert.equal(out[1].rhs, '1, 2');
});

test('is not fooled by text, comments, regular expressions or templates', () => {
    const code = [
        'function(){',
        '  this.a = "x = y, this.no = 1";',
        "  this.b = 'it\\'s = fine';",
        '  // this.skipped = 1',
        '  /* this.skipped2 = 1 */',
        '  this.c = /=,;/.test(s) ? 1 : 2;',
        '  this.d = `a ${ this.e = 5 } b = c`;',
        '  if (a == b && c === d && e <= f && g => 1) {}',
        '}',
    ].join('\n');
    assert.deepEqual(lefts(code), ['this.a', 'this.b', 'this.c', 'this.d', 'this.e']);
    assert.equal(extractAssignedFunctions(code)[2].rhs, '/=,;/.test(s) ? 1 : 2');
});

test('ends a right-hand side at the colon of an enclosing conditional but keeps its own', () => {
    const out = extractAssignedFunctions('function(){ x ? this.a = 1 : this.b = p ? 2 : 3 }');
    assert.deepEqual(out.map((o) => [o.left, o.rhs]), [['this.a', '1'], ['this.b', 'p ? 2 : 3']]);
});

test('handles compound operators and modern syntax', () => {
    const out = extractAssignedFunctions('function(a){ this.n += 2; this.v = a?.b ?? 3; this.g = async () => { await 1 }; }');
    assert.deepEqual(out.map((o) => [o.left, o.rhs]), [['this.n', '2'], ['this.v', 'a?.b ?? 3'], ['this.g', 'async () => { await 1 }']]);
});

test('agrees with a real parser on code shaped like the player constructor', () => {
    const code =
        'function(a,b){this.j=a;this.skipSettings=function(){return[{type:"TRANSPORT_CONTROLS_BUTTON_TYPE_PLAYBACK_SETTINGS"}]};' +
        'this.skipNext=(function(){var c=1;return function(){return"skipNextButton skipPreviousButton"}})();this.w=b?.c||{x:1,y:[2,3]}}';
    const ast = parse('(' + code + ')', { ecmaVersion: 'latest' });
    const expected = [];
    (function walk(node) {
        if (!node || typeof node.type !== 'string') return;
        if (node.type === 'AssignmentExpression' && node.left.type === 'MemberExpression') expected.push(code.slice(node.left.start - 1, node.left.end - 1));
        for (const key in node) {
            const child = node[key];
            if (Array.isArray(child)) child.forEach(walk);
            else if (child && typeof child === 'object') walk(child);
        }
    })(ast);
    assert.deepEqual(lefts(code), expected);
});
