const BUILTINS = {
  print:   { params:[{name:'v',type:'any'}],      returnType:'void'   },
  len:     { params:[{name:'s',type:'string'}],   returnType:'number' },
  toStr:   { params:[{name:'v',type:'any'}],      returnType:'string' },
  toNum:   { params:[{name:'v',type:'any'}],      returnType:'number' },
  parseInt:{ params:[{name:'v',type:'string'}],   returnType:'number' },
  floor:   { params:[{name:'n',type:'number'}],   returnType:'number' },
  ceil:    { params:[{name:'n',type:'number'}],   returnType:'number' },
  round:   { params:[{name:'n',type:'number'}],   returnType:'number' },
  abs:     { params:[{name:'n',type:'number'}],   returnType:'number' },
  max:     { params:[{name:'a',type:'number'},{name:'b',type:'number'}], returnType:'number' },
  min:     { params:[{name:'a',type:'number'},{name:'b',type:'number'}], returnType:'number' },
  sqrt:    { params:[{name:'n',type:'number'}],   returnType:'number' },
  pow:     { params:[{name:'b',type:'number'},{name:'e',type:'number'}], returnType:'number' },
  random:  { params:[],                            returnType:'number' },
  log:     { params:[{name:'v',type:'any'}],      returnType:'void'   },
  alert:   { params:[{name:'v',type:'any'}],      returnType:'void'   },
};

class TypeChecker {
  constructor() {
    this.scopes = [{}];
    this.functions = { ...BUILTINS };
    this.errors = [];
  }
  push() { this.scopes.push({}); }
  pop()  { this.scopes.pop(); }
  define(n,t) { this.scopes[this.scopes.length-1][n]=t; }
  lookup(n) { for(let i=this.scopes.length-1;i>=0;i--) if(n in this.scopes[i]) return this.scopes[i][n]; return null; }
  err(m) { this.errors.push(m); }

  typeOf(node) {
    switch(node.type){
      case 'Literal':
        if(typeof node.value==='number') return 'number';
        if(typeof node.value==='string') return 'string';
        if(typeof node.value==='boolean') return 'bool';
        return 'null';
      case 'Identifier': {
        const t=this.lookup(node.name);
        if(t===null) this.err(`Undefined variable '${node.name}'`);
        return t||'any';
      }
      case 'GroupExpr': return this.typeOf(node.expr);
      case 'UnaryExpr':
        if(node.op==='!') return 'bool';
        return 'number';
      case 'BinaryExpr': {
        const lt=this.typeOf(node.left), rt=this.typeOf(node.right);
        if(['+','-','*','/','%'].includes(node.op)){
          if(node.op==='+'&&(lt==='string'||rt==='string')) return 'string';
          return 'number';
        }
        return 'bool';
      }
      case 'CallExpr': {
        const n=node.callee.name;
        const fn=this.functions[n];
        if(!fn){ this.err(`Undefined function '${n}'`); return 'any'; }
        if(node.args.length!==fn.params.length) this.err(`'${n}' expects ${fn.params.length} args, got ${node.args.length}`);
        node.args.forEach((a,i)=>{ const at=this.typeOf(a), pt=fn.params[i]?.type; if(pt&&pt!=='any'&&at!=='any'&&at!==pt) this.err(`Arg ${i+1} of '${n}': expected '${pt}', got '${at}'`); });
        return fn.returnType||'any';
      }
      case 'Assignment': {
        const vt=this.lookup(node.name);
        if(vt===null) this.err(`Undefined variable '${node.name}'`);
        const et=this.typeOf(node.value);
        if(vt&&vt!=='any'&&et!=='any'&&et!==vt) this.err(`Cannot assign '${et}' to '${node.name}' (type '${vt}')`);
        return vt||'any';
      }
      default: return 'any';
    }
  }

  check(node) {
    switch(node.type){
      case 'Program': node.body.forEach(s=>this.check(s)); break;
      case 'Block': this.push(); node.body.forEach(s=>this.check(s)); this.pop(); break;
      case 'VarDecl': {
        const it=this.typeOf(node.init), dt=node.varType||it;
        if(node.varType&&node.varType!=='any'&&it!=='any'&&it!==node.varType) this.err(`'${node.name}': declared as '${node.varType}' but got '${it}'`);
        this.define(node.name,dt); break;
      }
      case 'FnDecl':
        this.functions[node.name]={params:node.params,returnType:node.returnType||'any'};
        this.define(node.name,'fn');
        this.push();
        node.params.forEach(p=>this.define(p.name,p.type||'any'));
        this.check(node.body);
        this.pop(); break;
      case 'ReturnStmt': if(node.value) this.typeOf(node.value); break;
      case 'IfStmt': this.typeOf(node.condition); this.check(node.consequent); if(node.alternate) this.check(node.alternate); break;
      case 'WhileStmt': this.typeOf(node.condition); this.check(node.body); break;
      case 'PrintStmt': this.typeOf(node.value); break;
      case 'ExprStmt': this.typeOf(node.expr); break;
    }
  }

  run(ast) { this.check(ast); return this.errors; }
}

export { TypeChecker };
