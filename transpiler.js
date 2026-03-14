'use strict';

/**
 * Transpiles a Typerscript AST to plain JavaScript source code.
 */
class Transpiler {
  constructor() {
    this.indent = 0;
  }

  pad() { return '  '.repeat(this.indent); }

  transpile(ast) {
    return ast.body.map(s => this.stmt(s)).join('\n');
  }

  stmt(node) {
    switch (node.type) {
      case 'VarDecl':
        return `${this.pad()}${node.kind} ${node.name} = ${this.expr(node.init)};`;

      case 'FnDecl': {
        const params = node.params.map(p => p.name).join(', ');
        this.indent++;
        const body = node.body.body.map(s => this.stmt(s)).join('\n');
        this.indent--;
        return `${this.pad()}function ${node.name}(${params}) {\n${body}\n${this.pad()}}`;
      }

      case 'ReturnStmt':
        return `${this.pad()}return${node.value ? ' ' + this.expr(node.value) : ''};`;

      case 'IfStmt': {
        let out = `${this.pad()}if (${this.expr(node.condition)}) `;
        out += this.stmtBlock(node.consequent);
        if (node.alternate) out += ` else ` + this.stmtBlock(node.alternate);
        return out;
      }

      case 'WhileStmt':
        return `${this.pad()}while (${this.expr(node.condition)}) ` + this.stmtBlock(node.body);

      case 'PrintStmt':
        return `${this.pad()}console.log(${this.expr(node.value)});`;

      case 'Block': {
        this.indent++;
        const inner = node.body.map(s => this.stmt(s)).join('\n');
        this.indent--;
        return `{\n${inner}\n${this.pad()}}`;
      }

      case 'ExprStmt':
        return `${this.pad()}${this.expr(node.expr)};`;

      default:
        return `/* unknown stmt: ${node.type} */`;
    }
  }

  stmtBlock(node) {
    if (node.type === 'Block') return this.stmt(node);
    this.indent++;
    const s = '{\n' + this.stmt(node) + '\n' + this.pad().slice(2) + '}';
    this.indent--;
    return s;
  }

  expr(node) {
    switch (node.type) {
      case 'Literal':
        if (typeof node.value === 'string') return JSON.stringify(node.value);
        if (node.value === null) return 'null';
        return String(node.value);

      case 'Identifier':
        return node.name;

      case 'GroupExpr':
        return `(${this.expr(node.expr)})`;

      case 'UnaryExpr':
        return `${node.op}${this.expr(node.operand)}`;

      case 'BinaryExpr':
        return `${this.expr(node.left)} ${node.op} ${this.expr(node.right)}`;

      case 'Assignment':
        return `${node.name} = ${this.expr(node.value)}`;

      case 'CallExpr':
        return `${this.expr(node.callee)}(${node.args.map(a => this.expr(a)).join(', ')})`;

      default:
        return `/* unknown expr: ${node.type} */`;
    }
  }
}

module.exports = { Transpiler };
