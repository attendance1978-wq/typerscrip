import { TokenType } from './lexer.js';

class Parser {
  constructor(tokens) { this.tokens = tokens; this.pos = 0; }
  err(m) { const t=this.peek(); throw new SyntaxError(`[Parser] Line ${t.line}: ${m} (got '${t.value}')`); }
  peek() { return this.tokens[this.pos]; }
  prev() { return this.tokens[this.pos-1]; }
  end() { return this.peek().type===TokenType.EOF; }
  adv() { if(!this.end()) this.pos++; return this.prev(); }
  check(t) { return !this.end()&&this.peek().type===t; }
  match(...ts) { for(const t of ts){ if(this.check(t)){this.adv();return true;} } return false; }
  expect(t,m) { if(this.check(t)) return this.adv(); this.err(m||`Expected '${t}'`); }

  parseType() {
    const ts=[TokenType.TYPE_NUMBER,TokenType.TYPE_STRING,TokenType.TYPE_BOOL,TokenType.TYPE_ANY,TokenType.TYPE_VOID];
    for(const t of ts){ if(this.check(t)){this.adv();return this.prev().value;} }
    this.err('Expected type annotation');
  }

  parse() { const b=[]; while(!this.end()) b.push(this.stmt()); return {type:'Program',body:b}; }

  stmt() {
    if(this.match(TokenType.LET,TokenType.CONST)) return this.varDecl();
    if(this.match(TokenType.FN)) return this.fnDecl();
    if(this.match(TokenType.RETURN)) return this.returnStmt();
    if(this.match(TokenType.IF)) return this.ifStmt();
    if(this.match(TokenType.WHILE)) return this.whileStmt();
    if(this.match(TokenType.PRINT)) return this.printStmt();
    if(this.check(TokenType.LBRACE)) return this.block();
    return this.exprStmt();
  }

  varDecl() {
    const kind=this.prev().value;
    const name=this.expect(TokenType.IDENTIFIER,'Expected variable name').value;
    let varType=null;
    if(this.match(TokenType.COLON)) varType=this.parseType();
    this.expect(TokenType.EQUALS,"Expected '='");
    const init=this.expr();
    this.match(TokenType.SEMICOLON);
    return {type:'VarDecl',kind,name,varType,init};
  }

  fnDecl() {
    const name=this.expect(TokenType.IDENTIFIER,'Expected function name').value;
    this.expect(TokenType.LPAREN,"Expected '('");
    const params=[];
    if(!this.check(TokenType.RPAREN)){
      do {
        const pName=this.expect(TokenType.IDENTIFIER,'Expected param name').value;
        let pType=null;
        if(this.match(TokenType.COLON)) pType=this.parseType();
        params.push({name:pName,type:pType});
      } while(this.match(TokenType.COMMA));
    }
    this.expect(TokenType.RPAREN,"Expected ')'");
    let returnType=null;
    if(this.match(TokenType.ARROW)) returnType=this.parseType();
    const body=this.block();
    return {type:'FnDecl',name,params,returnType,body};
  }

  returnStmt() {
    let value=null;
    if(!this.check(TokenType.SEMICOLON)&&!this.check(TokenType.RBRACE)) value=this.expr();
    this.match(TokenType.SEMICOLON);
    return {type:'ReturnStmt',value};
  }

  ifStmt() {
    this.expect(TokenType.LPAREN,"Expected '('");
    const cond=this.expr();
    this.expect(TokenType.RPAREN,"Expected ')'");
    const cons=this.stmt();
    let alt=null;
    if(this.match(TokenType.ELSE)) alt=this.stmt();
    return {type:'IfStmt',condition:cond,consequent:cons,alternate:alt};
  }

  whileStmt() {
    this.expect(TokenType.LPAREN,"Expected '('");
    const cond=this.expr();
    this.expect(TokenType.RPAREN,"Expected ')'");
    return {type:'WhileStmt',condition:cond,body:this.stmt()};
  }

  printStmt() {
    this.expect(TokenType.LPAREN,"Expected '('");
    const val=this.expr();
    this.expect(TokenType.RPAREN,"Expected ')'");
    this.match(TokenType.SEMICOLON);
    return {type:'PrintStmt',value:val};
  }

  block() {
    this.expect(TokenType.LBRACE,"Expected '{'");
    const b=[];
    while(!this.check(TokenType.RBRACE)&&!this.end()) b.push(this.stmt());
    this.expect(TokenType.RBRACE,"Expected '}'");
    return {type:'Block',body:b};
  }

  exprStmt() { const e=this.expr(); this.match(TokenType.SEMICOLON); return {type:'ExprStmt',expr:e}; }

  expr() { return this.assignment(); }

  assignment() {
    const e=this.or();
    if(this.match(TokenType.EQUALS,TokenType.PLUSEQ,TokenType.MINUSEQ,TokenType.STAREQ,TokenType.SLASHEQ)){
      const op=this.prev().type;
      const val=this.assignment();
      if(e.type==='Identifier'){
        if(op===TokenType.EQUALS) return {type:'Assignment',name:e.name,value:val};
        const opChar={[TokenType.PLUSEQ]:'+', [TokenType.MINUSEQ]:'-', [TokenType.STAREQ]:'*', [TokenType.SLASHEQ]:'/'}[op];
        return {type:'Assignment',name:e.name,value:{type:'BinaryExpr',op:opChar,left:e,right:val}};
      }
      throw new SyntaxError('Invalid assignment target');
    }
    return e;
  }

  or()  { let l=this.and(); while(this.match(TokenType.OR)) l={type:'BinaryExpr',op:'||',left:l,right:this.and()}; return l; }
  and() { let l=this.eq();  while(this.match(TokenType.AND)) l={type:'BinaryExpr',op:'&&',left:l,right:this.eq()}; return l; }
  eq()  { let l=this.cmp(); while(this.match(TokenType.EQ,TokenType.NEQ)) l={type:'BinaryExpr',op:this.prev().value,left:l,right:this.cmp()}; return l; }
  cmp() { let l=this.term(); while(this.match(TokenType.LT,TokenType.GT,TokenType.LTE,TokenType.GTE)) l={type:'BinaryExpr',op:this.prev().value,left:l,right:this.term()}; return l; }
  term(){ let l=this.factor(); while(this.match(TokenType.PLUS,TokenType.MINUS)) l={type:'BinaryExpr',op:this.prev().value,left:l,right:this.factor()}; return l; }
  factor(){ let l=this.unary(); while(this.match(TokenType.STAR,TokenType.SLASH,TokenType.PERCENT)) l={type:'BinaryExpr',op:this.prev().value,left:l,right:this.unary()}; return l; }
  unary(){
    if(this.match(TokenType.NOT)) return {type:'UnaryExpr',op:'!',operand:this.unary()};
    if(this.match(TokenType.MINUS)) return {type:'UnaryExpr',op:'-',operand:this.unary()};
    return this.call();
  }
  call(){
    let e=this.primary();
    while(this.match(TokenType.LPAREN)){
      const args=[];
      if(!this.check(TokenType.RPAREN)) do { args.push(this.expr()); } while(this.match(TokenType.COMMA));
      this.expect(TokenType.RPAREN,"Expected ')'");
      e={type:'CallExpr',callee:e,args};
    }
    return e;
  }
  primary(){
    if(this.match(TokenType.NUMBER)) return {type:'Literal',value:this.prev().value};
    if(this.match(TokenType.STRING)) return {type:'Literal',value:this.prev().value};
    if(this.match(TokenType.BOOLEAN)) return {type:'Literal',value:this.prev().value==='true'};
    if(this.match(TokenType.NULL)) return {type:'Literal',value:null};
    if(this.match(TokenType.IDENTIFIER)) return {type:'Identifier',name:this.prev().value};
    if(this.match(TokenType.LPAREN)){ const e=this.expr(); this.expect(TokenType.RPAREN,"Expected ')'"); return {type:'GroupExpr',expr:e}; }
    this.err('Expected expression');
  }
}

export { Parser };
