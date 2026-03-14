class ReturnSignal { constructor(v){this.value=v;} }

class Env {
  constructor(parent=null){ this.parent=parent; this.vars={}; }
  define(n,v){ this.vars[n]=v; }
  get(n){ if(n in this.vars) return this.vars[n]; if(this.parent) return this.parent.get(n); throw new ReferenceError(`[Runtime] Undefined variable '${n}'`); }
  set(n,v){ if(n in this.vars){this.vars[n]=v;return;} if(this.parent){this.parent.set(n,v);return;} throw new ReferenceError(`[Runtime] Undefined variable '${n}'`); }
}

const RUNTIME_BUILTINS = {
  print:    (v,out) => { out(v); return undefined; },
  log:      (v,out) => { out(v); return undefined; },
  alert:    (v)     => { if(typeof window!=='undefined') window.alert(String(v)); return undefined; },
  len:      (s)     => typeof s==='string' ? s.length : 0,
  toStr:    (v)     => String(v),
  toNum:    (v)     => Number(v),
  parseInt: (v)     => parseInt(v,10),
  floor:    (n)     => Math.floor(n),
  ceil:     (n)     => Math.ceil(n),
  round:    (n)     => Math.round(n),
  abs:      (n)     => Math.abs(n),
  max:      (a,b)   => Math.max(a,b),
  min:      (a,b)   => Math.min(a,b),
  sqrt:     (n)     => Math.sqrt(n),
  pow:      (b,e)   => Math.pow(b,e),
  random:   ()      => Math.random(),
};

class Interpreter {
  constructor(opts={}){
    this.out = opts.output || (v => { if(typeof console!=='undefined') console.log(v); });
    this.globals = new Env();
  }

  run(ast){ return this._block(ast.body, this.globals); }

  _block(stmts, env){
    const local=new Env(env);
    for(const s of stmts){
      const r=this._stmt(s,local);
      if(r instanceof ReturnSignal) return r;
    }
  }

  _stmt(node, env){
    switch(node.type){
      case 'VarDecl':   env.define(node.name, this._eval(node.init,env)); return;
      case 'FnDecl':    env.define(node.name,{__fn:true,params:node.params,body:node.body,closure:env}); return;
      case 'ReturnStmt': return new ReturnSignal(node.value ? this._eval(node.value,env) : undefined);
      case 'IfStmt':    return this._eval(node.condition,env) ? this._stmt(node.consequent,env) : node.alternate ? this._stmt(node.alternate,env) : undefined;
      case 'WhileStmt': { while(this._eval(node.condition,env)){ const r=this._stmt(node.body,env); if(r instanceof ReturnSignal) return r; } return; }
      case 'PrintStmt': this.out(this._eval(node.value,env)); return;
      case 'Block':     return this._block(node.body,env);
      case 'ExprStmt':  this._eval(node.expr,env); return;
      default: throw new Error(`[Runtime] Unknown statement: ${node.type}`);
    }
  }

  _eval(node, env){
    switch(node.type){
      case 'Literal':   return node.value;
      case 'Identifier':
        if(node.name in RUNTIME_BUILTINS) return (...args) => RUNTIME_BUILTINS[node.name](...args, this.out);
        return env.get(node.name);
      case 'GroupExpr': return this._eval(node.expr,env);
      case 'UnaryExpr': { const v=this._eval(node.operand,env); return node.op==='-'?-v:!v; }
      case 'BinaryExpr': {
        const l=this._eval(node.left,env), r=this._eval(node.right,env);
        switch(node.op){
          case '+': return l+r; case '-': return l-r; case '*': return l*r;
          case '/': if(r===0) throw new Error('[Runtime] Division by zero'); return l/r;
          case '%': return l%r;
          case '==': return l===r; case '!=': return l!==r;
          case '<': return l<r; case '>': return l>r; case '<=': return l<=r; case '>=': return l>=r;
          case '&&': return l&&r; case '||': return l||r;
        }
      }
      case 'Assignment': { const v=this._eval(node.value,env); env.set(node.name,v); return v; }
      case 'CallExpr': {
        const callee=this._eval(node.callee,env);
        const args=node.args.map(a=>this._eval(a,env));
        if(typeof callee==='function') return callee(...args);
        if(callee?.__fn){
          const fe=new Env(callee.closure);
          callee.params.forEach((p,i)=>fe.define(p.name,args[i]??null));
          const r=this._block(callee.body.body,fe);
          return r instanceof ReturnSignal ? r.value : null;
        }
        throw new TypeError(`[Runtime] '${node.callee.name}' is not callable`);
      }
      default: throw new Error(`[Runtime] Unknown expression: ${node.type}`);
    }
  }
}

export { Interpreter };
