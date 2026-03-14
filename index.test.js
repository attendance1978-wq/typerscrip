'use strict';

const tps = require('../src/index');

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    passed++;
  } catch (e) {
    console.error(`  \x1b[31m✗\x1b[0m ${name}`);
    console.error(`    ${e.message}`);
    failed++;
  }
}

function assert(actual, expected) {
  if (actual !== expected) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function capture(source) {
  const lines = [];
  tps.run(source, { output: v => lines.push(String(v)) });
  return lines;
}

// ── Lexer ─────────────────────────────────────────────────────────────────────
console.log('\nLexer');
test('tokenises numbers', () => {
  const tokens = tps.tokenize('42');
  assert(tokens[0].value, 42);
});
test('tokenises strings', () => {
  const tokens = tps.tokenize('"hello"');
  assert(tokens[0].value, 'hello');
});
test('tokenises keywords', () => {
  const tokens = tps.tokenize('let const fn return');
  assert(tokens[0].type, 'let');
  assert(tokens[1].type, 'const');
  assert(tokens[2].type, 'fn');
  assert(tokens[3].type, 'return');
});
test('tokenises arrow ->', () => {
  const tokens = tps.tokenize('->');
  assert(tokens[0].type, '->');
});

// ── Parser ────────────────────────────────────────────────────────────────────
console.log('\nParser');
test('parses variable declaration', () => {
  const ast = tps.parse('let x: number = 42;');
  assert(ast.body[0].type, 'VarDecl');
  assert(ast.body[0].name, 'x');
  assert(ast.body[0].init.value, 42);
});
test('parses function declaration', () => {
  const ast = tps.parse('fn add(a: number, b: number) -> number { return a + b; }');
  assert(ast.body[0].type, 'FnDecl');
  assert(ast.body[0].name, 'add');
  assert(ast.body[0].params.length, 2);
});
test('parses if/else', () => {
  const ast = tps.parse('if (true) { print("yes"); } else { print("no"); }');
  assert(ast.body[0].type, 'IfStmt');
});

// ── Type Checker ──────────────────────────────────────────────────────────────
console.log('\nType Checker');
test('no errors for valid code', () => {
  const { errors } = tps.typecheck('let x: number = 10;');
  assert(errors.length, 0);
});
test('catches type mismatch in var decl', () => {
  const { errors } = tps.typecheck('let x: number = "hello";');
  if (errors.length === 0) throw new Error('Expected a type error');
});
test('catches undefined variable', () => {
  const { errors } = tps.typecheck('let y: number = x + 1;');
  if (errors.length === 0) throw new Error('Expected undefined variable error');
});

// ── Interpreter ───────────────────────────────────────────────────────────────
console.log('\nInterpreter');
test('arithmetic', () => {
  const out = capture('print(2 + 3 * 4);');
  assert(out[0], '14');
});
test('string concatenation', () => {
  const out = capture('print("hello" + " " + "world");');
  assert(out[0], 'hello world');
});
test('variable assignment', () => {
  const out = capture('let x: number = 10; x = x + 5; print(x);');
  assert(out[0], '15');
});
test('function call', () => {
  const out = capture('fn double(n: number) -> number { return n * 2; } print(double(7));');
  assert(out[0], '14');
});
test('if/else true branch', () => {
  const out = capture('if (1 < 2) { print("yes"); } else { print("no"); }');
  assert(out[0], 'yes');
});
test('if/else false branch', () => {
  const out = capture('if (1 > 2) { print("yes"); } else { print("no"); }');
  assert(out[0], 'no');
});
test('while loop', () => {
  const out = capture('let i: number = 0; while (i < 3) { print(i); i = i + 1; }');
  assert(out.join(','), '0,1,2');
});
test('recursion (fibonacci)', () => {
  const out = capture('fn fib(n: number) -> number { if (n <= 1) { return n; } return fib(n-1) + fib(n-2); } print(fib(10));');
  assert(out[0], '55');
});
test('built-in sqrt', () => {
  const out = capture('print(sqrt(9));');
  assert(out[0], '3');
});
test('built-in abs', () => {
  const out = capture('print(abs(-42));');
  assert(out[0], '42');
});

// ── Transpiler ────────────────────────────────────────────────────────────────
console.log('\nTranspiler');
test('transpiles let declaration', () => {
  const { js } = tps.transpile('let x: number = 5;');
  if (!js.includes('let x = 5')) throw new Error(`Unexpected output: ${js}`);
});
test('transpiles print to console.log', () => {
  const { js } = tps.transpile('print("hi");');
  if (!js.includes('console.log')) throw new Error(`Missing console.log in: ${js}`);
});
test('transpiles function', () => {
  const { js } = tps.transpile('fn add(a: number, b: number) -> number { return a + b; }');
  if (!js.includes('function add(a, b)')) throw new Error(`Unexpected output: ${js}`);
});

// ── Summary ───────────────────────────────────────────────────────────────────
console.log(`\n${passed + failed} tests: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m\n`);
if (failed > 0) process.exit(1);
