'use strict';

const TokenType = {
  NUMBER: 'NUMBER', STRING: 'STRING', BOOLEAN: 'BOOLEAN', NULL: 'NULL',
  TYPE_NUMBER: 'type:number', TYPE_STRING: 'type:string',
  TYPE_BOOL: 'type:bool', TYPE_ANY: 'type:any', TYPE_VOID: 'type:void',
  LET: 'let', CONST: 'const', FN: 'fn', RETURN: 'return',
  IF: 'if', ELSE: 'else', WHILE: 'while', FOR: 'for',
  PRINT: 'print', IMPORT: 'import',
  COLON: ':', EQUALS: '=', ARROW: '->', SEMICOLON: ';', COMMA: ',',
  LPAREN: '(', RPAREN: ')', LBRACE: '{', RBRACE: '}',
  LBRACKET: '[', RBRACKET: ']', DOT: '.', DOTDOT: '..',
  PLUS: '+', MINUS: '-', STAR: '*', SLASH: '/', PERCENT: '%',
  EQ: '==', NEQ: '!=', LT: '<', GT: '>', LTE: '<=', GTE: '>=',
  AND: '&&', OR: '||', NOT: '!',
  PLUSEQ: '+=', MINUSEQ: '-=', STAREQ: '*=', SLASHEQ: '/=',
  IDENTIFIER: 'IDENTIFIER', EOF: 'EOF',
};

const KEYWORDS = new Set([
  'let','const','fn','return','if','else','while','for',
  'print','true','false','null','number','string','bool','any','void',
]);

class Token {
  constructor(type, value, line) { this.type = type; this.value = value; this.line = line; }
}

class Lexer {
  constructor(source) { this.src = source; this.pos = 0; this.line = 1; this.tokens = []; }
  err(m) { throw new SyntaxError(`[Lexer] Line ${this.line}: ${m}`); }
  peek(o=0) { return this.src[this.pos+o]; }
  adv() { return this.src[this.pos++]; }
  end() { return this.pos >= this.src.length; }
  match(ch) { if (!this.end() && this.src[this.pos]===ch){ this.pos++; return true; } return false; }

  skipWS() {
    while (!this.end()) {
      const c = this.peek();
      if (c===' '||c==='\r'||c==='\t') { this.adv(); }
      else if (c==='\n') { this.line++; this.adv(); }
      else if (c==='/'&&this.peek(1)==='/') { while(!this.end()&&this.peek()!=='\n') this.adv(); }
      else if (c==='/'&&this.peek(1)==='*') {
        this.adv(); this.adv();
        while(!this.end()){if(this.peek()==='\n')this.line++;if(this.adv()==='*'&&this.peek()==='/'){this.adv();break;}}
      } else break;
    }
  }

  readStr(q) {
    let s='';
    while(!this.end()&&this.peek()!==q){
      if(this.peek()==='\\'){this.adv();const e=this.adv();s+=e==='n'?'\n':e==='t'?'\t':e;}
      else s+=this.adv();
    }
    if(this.end()) this.err('Unterminated string');
    this.adv();
    return s;
  }

  readNum() {
    let n='';
    while(!this.end()&&/[0-9.]/.test(this.peek())) n+=this.adv();
    return parseFloat(n);
  }

  readId() {
    let id='';
    while(!this.end()&&/[a-zA-Z0-9_]/.test(this.peek())) id+=this.adv();
    return id;
  }

  tokenize() {
    while(!this.end()){
      this.skipWS();
      if(this.end()) break;
      const line=this.line;
      const c=this.adv();

      if(c==='"'||c==="'") { this.tokens.push(new Token(TokenType.STRING,this.readStr(c),line)); continue; }
      if(/[0-9]/.test(c)){ this.pos--; this.tokens.push(new Token(TokenType.NUMBER,this.readNum(),line)); continue; }
      if(/[a-zA-Z_]/.test(c)){
        this.pos--;
        const id=this.readId();
        let type=TokenType.IDENTIFIER;
        if(id==='true'||id==='false') type=TokenType.BOOLEAN;
        else if(id==='null') type=TokenType.NULL;
        else if(id==='number') type=TokenType.TYPE_NUMBER;
        else if(id==='string') type=TokenType.TYPE_STRING;
        else if(id==='bool') type=TokenType.TYPE_BOOL;
        else if(id==='any') type=TokenType.TYPE_ANY;
        else if(id==='void') type=TokenType.TYPE_VOID;
        else if(KEYWORDS.has(id)) type=id;
        this.tokens.push(new Token(type,id,line));
        continue;
      }

      switch(c){
        case '(': this.tokens.push(new Token(TokenType.LPAREN,c,line)); break;
        case ')': this.tokens.push(new Token(TokenType.RPAREN,c,line)); break;
        case '{': this.tokens.push(new Token(TokenType.LBRACE,c,line)); break;
        case '}': this.tokens.push(new Token(TokenType.RBRACE,c,line)); break;
        case '[': this.tokens.push(new Token(TokenType.LBRACKET,c,line)); break;
        case ']': this.tokens.push(new Token(TokenType.RBRACKET,c,line)); break;
        case ',': this.tokens.push(new Token(TokenType.COMMA,c,line)); break;
        case ';': this.tokens.push(new Token(TokenType.SEMICOLON,c,line)); break;
        case ':': this.tokens.push(new Token(TokenType.COLON,c,line)); break;
        case '.': this.tokens.push(new Token(TokenType.DOT,c,line)); break;
        case '%': this.tokens.push(new Token(TokenType.PERCENT,c,line)); break;
        case '+': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.PLUSEQ :TokenType.PLUS,  e?'+=':'+', line)); break; }
        case '*': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.STAREQ :TokenType.STAR,  e?'*=':'*', line)); break; }
        case '/': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.SLASHEQ:TokenType.SLASH, e?'/=':'/', line)); break; }
        case '-':
          if(this.match('>'))      this.tokens.push(new Token(TokenType.ARROW,   '->',  line));
          else if(this.match('=')) this.tokens.push(new Token(TokenType.MINUSEQ, '-=',  line));
          else                     this.tokens.push(new Token(TokenType.MINUS,   '-',   line));
          break;
        case '=': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.EQ :TokenType.EQUALS, e?'==':'=', line)); break; }
        case '!': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.NEQ:TokenType.NOT,    e?'!=':'!', line)); break; }
        case '<': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.LTE:TokenType.LT,     e?'<=':'<', line)); break; }
        case '>': { const e=this.match('='); this.tokens.push(new Token(e?TokenType.GTE:TokenType.GT,     e?'>=':'>', line)); break; }
        case '&': if(this.match('&')) this.tokens.push(new Token(TokenType.AND,'&&',line)); else this.err(`Unexpected '&'`); break;
        case '|': if(this.match('|')) this.tokens.push(new Token(TokenType.OR,'||',line)); else this.err(`Unexpected '|'`); break;
        default: this.err(`Unexpected character '${c}'`);
      }
    }
    this.tokens.push(new Token(TokenType.EOF,null,this.line));
    return this.tokens;
  }
}

export { Lexer, Token, TokenType };
