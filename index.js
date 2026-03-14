import { Lexer }       from './lexer.js';
import { Parser }      from './parser.js';
import { TypeChecker } from './typechecker.js';
import { Interpreter } from './interpreter.js';
import { parseTemplate } from './template.js';

function tokenize(source) { return new Lexer(source).tokenize(); }
function parse(source)    { return new Parser(new Lexer(source).tokenize()).parse(); }
function typecheck(source){ const ast=parse(source); const errors=new TypeChecker().run(ast); return {ast,errors}; }

function run(source, opts={}) {
  const {ast,errors}=typecheck(source);
  if(errors.length&&!opts.ignoreTypeErrors) throw new TypeError(`Typerscript type errors:\n  ${errors.join('\n  ')}`);
  new Interpreter(opts).run(ast);
  return {errors};
}

function renderTemplate(source, opts={}) {
  const segments = parseTemplate(source);
  const parts = [];
  const interp = new Interpreter({ output: v => parts.push(String(v)) });
  const sharedEnv = interp.globals;

  for (const seg of segments) {
    if (seg.type === 'html') {
      parts.push(seg.content);
    } else {
      const code = seg.content.trim();
      if (!code) continue;
      const {ast, errors} = typecheck(code);
      if (errors.length && !opts.ignoreTypeErrors) {
        parts.push(`<!-- TPS type error: ${errors.join(' | ')} -->`);
        continue;
      }
      interp._block(ast.body, sharedEnv);
    }
  }
  return parts.join('');
}

async function loadTemplate(url, target, opts={}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`[typerscript] Failed to load ${url}: ${res.status}`);
  const source = await res.text();
  const html = renderTemplate(source, opts);
  let el = typeof target==='string' ? document.querySelector(target) : (target||document.body);
  if (!el) throw new Error(`[typerscript] Target not found: ${target}`);
  el.innerHTML = html;
  return html;
}

function autoRun(opts={}) {
  document.querySelectorAll('script[type="text/tps"]').forEach(el => {
    try {
      const html = renderTemplate(el.textContent, opts);
      const frag = document.createRange().createContextualFragment(html);
      el.replaceWith(frag);
    } catch(e) { console.error('[typerscript]', e.message); }
  });
}

function boot(opts={}) {
  if (document.readyState==='loading') {
    document.addEventListener('DOMContentLoaded', ()=>autoRun(opts));
  } else { autoRun(opts); }
}

export { renderTemplate, loadTemplate, parseTemplate, autoRun, boot, run, tokenize, parse, typecheck, Lexer, Parser, TypeChecker, Interpreter };
