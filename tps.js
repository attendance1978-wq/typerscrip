#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const tps = require('../src/index');

const args = process.argv.slice(2);

const HELP = `
  typerscript — a typed scripting language (.tps)

  Usage:
    tps run   <file.tps>              Execute a .tps file
    tps build <file.tps> [out.js]     Transpile to JavaScript
    tps check <file.tps>              Type-check without running
    tps tokens <file.tps>             Print token stream (debug)
    tps ast   <file.tps>              Print AST (debug)

  Options:
    --no-types    Skip type checking (run mode only)
    -h, --help    Show this help

  Example:
    tps run hello.tps
    tps build app.tps app.js
`.trimEnd();

function bail(msg) {
  console.error(`\x1b[31merror:\x1b[0m ${msg}`);
  process.exit(1);
}

function readTps(file) {
  const resolved = path.resolve(file);
  if (!fs.existsSync(resolved)) bail(`File not found: ${resolved}`);
  if (path.extname(resolved) !== '.tps') bail(`Expected a .tps file, got '${path.extname(resolved)}'`);
  return fs.readFileSync(resolved, 'utf8');
}

const [cmd, ...rest] = args;

if (!cmd || cmd === '-h' || cmd === '--help') {
  console.log(HELP);
  process.exit(0);
}

try {
  switch (cmd) {
    case 'run': {
      const [file, ...flags] = rest;
      if (!file) bail('Usage: tps run <file.tps>');
      const noTypes = flags.includes('--no-types');
      const source = readTps(file);
      tps.run(source, { ignoreTypeErrors: noTypes });
      break;
    }

    case 'build': {
      const [file, outFile] = rest;
      if (!file) bail('Usage: tps build <file.tps> [out.js]');
      const source = readTps(file);
      const { js, errors } = tps.transpile(source);
      if (errors.length) {
        console.warn('\x1b[33mType warnings:\x1b[0m');
        errors.forEach(e => console.warn('  ' + e));
      }
      const dest = outFile || file.replace(/\.tps$/, '.js');
      fs.writeFileSync(path.resolve(dest), js, 'utf8');
      console.log(`\x1b[32m✓\x1b[0m Transpiled → ${dest}`);
      break;
    }

    case 'check': {
      const [file] = rest;
      if (!file) bail('Usage: tps check <file.tps>');
      const source = readTps(file);
      const { errors } = tps.typecheck(source);
      if (errors.length === 0) {
        console.log('\x1b[32m✓ No type errors found.\x1b[0m');
      } else {
        console.error('\x1b[31mType errors:\x1b[0m');
        errors.forEach(e => console.error('  ' + e));
        process.exit(1);
      }
      break;
    }

    case 'tokens': {
      const [file] = rest;
      if (!file) bail('Usage: tps tokens <file.tps>');
      const source = readTps(file);
      const tokens = tps.tokenize(source);
      tokens.forEach(t => console.log(`[${String(t.line).padStart(3)}] ${t.type.padEnd(20)} ${JSON.stringify(t.value)}`));
      break;
    }

    case 'ast': {
      const [file] = rest;
      if (!file) bail('Usage: tps ast <file.tps>');
      const source = readTps(file);
      const ast = tps.parse(source);
      console.log(JSON.stringify(ast, null, 2));
      break;
    }

    default:
      console.error(`Unknown command: '${cmd}'\n`);
      console.log(HELP);
      process.exit(1);
  }
} catch (err) {
  bail(err.message);
}
