/**
 * Tiny safe formula language. No eval(), no JS.
 *
 * numbers, "strings", true/false
 * paths: site.condition, site.pest-pressure, env.rain, in.wood, clock
 * + - * /  == != < > <= >=  and or not
 * min(...) max(...) clamp(x, lo, hi)
 * random.random()  random.randint(a, b)   // b inclusive
 */

export type ExprAst =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "boolean"; value: boolean }
  | { kind: "path"; parts: string[] }
  | { kind: "unary"; op: "-" | "not"; arg: ExprAst }
  | { kind: "binary"; op: BinaryOp; left: ExprAst; right: ExprAst }
  | { kind: "call"; name: Builtin; args: ExprAst[] };

export type BinaryOp =
  | "+"
  | "-"
  | "*"
  | "/"
  | "=="
  | "!="
  | "<"
  | ">"
  | "<="
  | ">="
  | "and"
  | "or";

export type Builtin =
  | "min"
  | "max"
  | "clamp"
  | "random.random"
  | "random.randint";

export type ScalarValue = number | boolean | string;

/** Evaluation context. Optional `__random` injects RNG for tests (0..1). */
export type EvalContext = Record<string, unknown> & {
  __random?: () => number;
};

type Token =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "id"; v: string }
  | { t: "op"; v: string }
  | { t: "lparen" }
  | { t: "rparen" }
  | { t: "comma" }
  | { t: "dot" }
  | { t: "eof" };

const BUILTINS = new Set<string>([
  "min",
  "max",
  "clamp",
  "random.random",
  "random.randint",
]);

/** Catalog for docs + autocomplete (insert text → description). */
export const FORMULA_LEXICON: { insert: string; label: string; group: string }[] =
  [
    { insert: "site.", label: "site.* — this tile / instance state", group: "paths" },
    { insert: "env.", label: "env.* — global pack environment", group: "paths" },
    { insert: "clock", label: "clock — scenario step (hours in wood-grain)", group: "paths" },
    { insert: "in.", label: "in.* — process input amounts", group: "paths" },
    { insert: "min(a, b)", label: "min(a, b, …)", group: "functions" },
    { insert: "max(a, b)", label: "max(a, b, …)", group: "functions" },
    { insert: "clamp(x, lo, hi)", label: "clamp(x, lo, hi)", group: "functions" },
    {
      insert: "random.random()",
      label: "random.random() — float in [0, 1)",
      group: "random",
    },
    {
      insert: "random.randint(0, 10)",
      label: "random.randint(a, b) — int a..b inclusive",
      group: "random",
    },
  ];

export class ExprError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExprError";
  }
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = source;

  const peek = () => s[i] ?? "";
  const isDigit = (c: string) => c >= "0" && c <= "9";
  const isIdentStart = (c: string) =>
    (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_";
  const isIdentPart = (c: string) =>
    isIdentStart(c) || isDigit(c) || c === "-";

  while (i < s.length) {
    const c = peek();
    if (c === " " || c === "\t" || c === "\n" || c === "\r") {
      i += 1;
      continue;
    }
    if (isDigit(c) || (c === "." && isDigit(s[i + 1] ?? ""))) {
      const start = i;
      while (isDigit(peek())) i += 1;
      if (peek() === ".") {
        i += 1;
        if (!isDigit(peek())) {
          throw new ExprError(`invalid number at ${start}`);
        }
        while (isDigit(peek())) i += 1;
      }
      tokens.push({ t: "num", v: Number(s.slice(start, i)) });
      continue;
    }
    if (c === '"') {
      i += 1;
      let value = "";
      while (i < s.length && s[i] !== '"') {
        if (s[i] === "\\" && i + 1 < s.length) {
          const next = s[i + 1];
          if (next === '"' || next === "\\") {
            value += next;
            i += 2;
            continue;
          }
        }
        value += s[i];
        i += 1;
      }
      if (s[i] !== '"') throw new ExprError("unterminated string");
      i += 1;
      tokens.push({ t: "str", v: value });
      continue;
    }
    if (isIdentStart(c)) {
      const start = i;
      i += 1;
      while (isIdentPart(peek())) i += 1;
      const raw = s.slice(start, i);
      if (raw === "and" || raw === "or" || raw === "not") {
        tokens.push({ t: "op", v: raw });
      } else {
        tokens.push({ t: "id", v: raw });
      }
      continue;
    }
    if (c === "(") {
      tokens.push({ t: "lparen" });
      i += 1;
      continue;
    }
    if (c === ")") {
      tokens.push({ t: "rparen" });
      i += 1;
      continue;
    }
    if (c === ",") {
      tokens.push({ t: "comma" });
      i += 1;
      continue;
    }
    if (c === ".") {
      tokens.push({ t: "dot" });
      i += 1;
      continue;
    }
    const two = s.slice(i, i + 2);
    if (two === "==" || two === "!=" || two === "<=" || two === ">=") {
      tokens.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    if ("+-*/<>".includes(c)) {
      tokens.push({ t: "op", v: c });
      i += 1;
      continue;
    }
    throw new ExprError(`unexpected character ${JSON.stringify(c)} at ${i}`);
  }
  tokens.push({ t: "eof" });
  return tokens;
}

class Parser {
  private pos = 0;
  private tokens: Token[];
  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  parse(): ExprAst {
    const ast = this.parseOr();
    this.expect("eof", "unexpected trailing input");
    return ast;
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? { t: "eof" };
  }

  private eat(): Token {
    const tok = this.peek();
    this.pos += 1;
    return tok;
  }

  private expect(t: Token["t"], message: string): Token {
    const tok = this.peek();
    if (tok.t !== t) throw new ExprError(message);
    return this.eat();
  }

  private parseOr(): ExprAst {
    let left = this.parseAnd();
    while (this.isOp("or")) {
      this.eat();
      left = { kind: "binary", op: "or", left, right: this.parseAnd() };
    }
    return left;
  }

  private parseAnd(): ExprAst {
    let left = this.parseNot();
    while (this.isOp("and")) {
      this.eat();
      left = { kind: "binary", op: "and", left, right: this.parseNot() };
    }
    return left;
  }

  private parseNot(): ExprAst {
    if (this.isOp("not")) {
      this.eat();
      return { kind: "unary", op: "not", arg: this.parseNot() };
    }
    return this.parseComparison();
  }

  private parseComparison(): ExprAst {
    const left = this.parseAdd();
    const tok = this.peek();
    if (tok.t === "op" && ["==", "!=", "<", ">", "<=", ">="].includes(tok.v)) {
      this.eat();
      return {
        kind: "binary",
        op: tok.v as BinaryOp,
        left,
        right: this.parseAdd(),
      };
    }
    return left;
  }

  private parseAdd(): ExprAst {
    let left = this.parseMul();
    while (this.isOp("+") || this.isOp("-")) {
      const op = (this.eat() as { t: "op"; v: string }).v as BinaryOp;
      left = { kind: "binary", op, left, right: this.parseMul() };
    }
    return left;
  }

  private parseMul(): ExprAst {
    let left = this.parseUnary();
    while (this.isOp("*") || this.isOp("/")) {
      const op = (this.eat() as { t: "op"; v: string }).v as BinaryOp;
      left = { kind: "binary", op, left, right: this.parseUnary() };
    }
    return left;
  }

  private parseUnary(): ExprAst {
    if (this.isOp("-")) {
      this.eat();
      return { kind: "unary", op: "-", arg: this.parseUnary() };
    }
    return this.parsePrimary();
  }

  private parseArgs(): ExprAst[] {
    const args: ExprAst[] = [];
    if (this.peek().t !== "rparen") {
      args.push(this.parseOr());
      while (this.peek().t === "comma") {
        this.eat();
        args.push(this.parseOr());
      }
    }
    this.expect("rparen", "expected ) after arguments");
    return args;
  }

  private parsePrimary(): ExprAst {
    const tok = this.peek();
    if (tok.t === "num") {
      this.eat();
      return { kind: "number", value: tok.v };
    }
    if (tok.t === "str") {
      this.eat();
      return { kind: "string", value: tok.v };
    }
    if (tok.t === "id" && tok.v === "true") {
      this.eat();
      return { kind: "boolean", value: true };
    }
    if (tok.t === "id" && tok.v === "false") {
      this.eat();
      return { kind: "boolean", value: false };
    }
    if (tok.t === "lparen") {
      this.eat();
      const inner = this.parseOr();
      this.expect("rparen", "expected )");
      return inner;
    }
    if (tok.t === "id") {
      const parts = [tok.v];
      this.eat();
      while (this.peek().t === "dot") {
        this.eat();
        const next = this.peek();
        if (next.t !== "id") throw new ExprError("expected name after .");
        parts.push(next.v);
        this.eat();
      }
      if (this.peek().t === "lparen") {
        const name = parts.join(".");
        if (!BUILTINS.has(name)) {
          throw new ExprError(`unknown function ${name}`);
        }
        this.eat();
        const args = this.parseArgs();
        this.assertArity(name as Builtin, args.length);
        return { kind: "call", name: name as Builtin, args };
      }
      return { kind: "path", parts };
    }
    throw new ExprError("expected number, string, path, or (");
  }

  private assertArity(name: Builtin, n: number) {
    if (name === "clamp" && n !== 3) {
      throw new ExprError("clamp(x, lo, hi) takes 3 arguments");
    }
    if ((name === "min" || name === "max") && n < 2) {
      throw new ExprError(`${name} needs at least 2 arguments`);
    }
    if (name === "random.random" && n !== 0) {
      throw new ExprError("random.random() takes no arguments");
    }
    if (name === "random.randint" && n !== 2) {
      throw new ExprError("random.randint(a, b) takes 2 arguments");
    }
  }

  private isOp(v: string): boolean {
    const tok = this.peek();
    return tok.t === "op" && tok.v === v;
  }
}

export function parseFormula(source: string): ExprAst {
  const trimmed = source.trim();
  if (!trimmed) throw new ExprError("empty formula");
  return new Parser(tokenize(trimmed)).parse();
}

function asNumber(value: ScalarValue, label: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new ExprError(`${label} is not a number`);
  }
  return value;
}

function asBool(value: ScalarValue): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return value.length > 0;
}

function lookup(ctx: EvalContext, parts: string[]): ScalarValue {
  let current: unknown = ctx;
  for (const part of parts) {
    if (part === "__random") {
      throw new ExprError(`unknown path ${parts.join(".")}`);
    }
    if (current === null || current === undefined || typeof current !== "object") {
      throw new ExprError(`unknown path ${parts.join(".")}`);
    }
    current = (current as Record<string, unknown>)[part];
  }
  if (
    typeof current === "number" ||
    typeof current === "boolean" ||
    typeof current === "string"
  ) {
    return current;
  }
  throw new ExprError(`unknown path ${parts.join(".")}`);
}

function rng(ctx: EvalContext): number {
  const fn = ctx.__random;
  const u = typeof fn === "function" ? fn() : Math.random();
  if (typeof u !== "number" || Number.isNaN(u) || u < 0 || u >= 1) {
    throw new ExprError("random source must return a number in [0, 1)");
  }
  return u;
}

export function evalAst(ast: ExprAst, ctx: EvalContext): ScalarValue {
  switch (ast.kind) {
    case "number":
      return ast.value;
    case "string":
      return ast.value;
    case "boolean":
      return ast.value;
    case "path":
      return lookup(ctx, ast.parts);
    case "unary": {
      const arg = evalAst(ast.arg, ctx);
      if (ast.op === "not") return !asBool(arg);
      return -asNumber(arg, "unary minus");
    }
    case "call": {
      if (ast.name === "random.random") {
        return rng(ctx);
      }
      if (ast.name === "random.randint") {
        const a = Math.trunc(asNumber(evalAst(ast.args[0]!, ctx), "random.randint"));
        const b = Math.trunc(asNumber(evalAst(ast.args[1]!, ctx), "random.randint"));
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        const span = hi - lo + 1;
        return lo + Math.floor(rng(ctx) * span);
      }
      const args = ast.args.map((a) => asNumber(evalAst(a, ctx), ast.name));
      if (ast.name === "min") return Math.min(...args);
      if (ast.name === "max") return Math.max(...args);
      return Math.min(args[2]!, Math.max(args[1]!, args[0]!));
    }
    case "binary": {
      if (ast.op === "and") {
        return asBool(evalAst(ast.left, ctx)) && asBool(evalAst(ast.right, ctx));
      }
      if (ast.op === "or") {
        return asBool(evalAst(ast.left, ctx)) || asBool(evalAst(ast.right, ctx));
      }
      const left = evalAst(ast.left, ctx);
      const right = evalAst(ast.right, ctx);
      switch (ast.op) {
        case "+":
          return asNumber(left, "+") + asNumber(right, "+");
        case "-":
          return asNumber(left, "-") - asNumber(right, "-");
        case "*":
          return asNumber(left, "*") * asNumber(right, "*");
        case "/": {
          const d = asNumber(right, "/");
          if (d === 0) throw new ExprError("division by zero");
          return asNumber(left, "/") / d;
        }
        case "==":
          return left === right;
        case "!=":
          return left !== right;
        case "<":
          return asNumber(left, "<") < asNumber(right, "<");
        case ">":
          return asNumber(left, ">") > asNumber(right, ">");
        case "<=":
          return asNumber(left, "<=") <= asNumber(right, "<=");
        case ">=":
          return asNumber(left, ">=") >= asNumber(right, ">=");
      }
    }
  }
}

export function evalFormula(source: string, ctx: EvalContext): ScalarValue {
  return evalAst(parseFormula(source), ctx);
}

export function evalExpr(
  expr: number | string,
  ctx: EvalContext,
): ScalarValue {
  if (typeof expr === "number") return expr;
  return evalFormula(expr, ctx);
}

/** Parse-only: used when writing a document so bad formulas never persist. */
export function assertFormula(source: string): void {
  parseFormula(source);
}

export function assertExpr(expr: number | string): void {
  if (typeof expr === "number") {
    if (!Number.isFinite(expr)) throw new ExprError("non-finite number");
    return;
  }
  assertFormula(expr);
}

/** Completions for a pack + optional site type (defaults / field defs). */
export function formulaCompletions(
  document: {
    env: Record<string, unknown>;
    constants: Record<string, number>;
    fieldDefs: { key: string; appliesTo: string }[];
    sites: { id: string; state: Record<string, unknown> }[];
    stocks: { id: string }[];
  },
  siteTypeId?: string,
): { insert: string; label: string; group: string }[] {
  const out = [...FORMULA_LEXICON];
  for (const [key, value] of Object.entries(document.env)) {
    out.push({
      insert: `env.${key}`,
      label: `env.${key} (= ${String(value)})`,
      group: "env",
    });
  }
  for (const [key, value] of Object.entries(document.constants)) {
    out.push({
      insert: key,
      label: `${key} (= ${value})`,
      group: "constants",
    });
  }
  const site = siteTypeId
    ? document.sites.find((s) => s.id === siteTypeId)
    : undefined;
  if (site) {
    for (const key of Object.keys(site.state)) {
      out.push({
        insert: `site.${key}`,
        label: `site.${key}`,
        group: "site",
      });
    }
  }
  for (const def of document.fieldDefs) {
    if (def.appliesTo === "site") {
      const insert = `site.${def.key}`;
      if (!out.some((c) => c.insert === insert)) {
        out.push({ insert, label: insert, group: "site" });
      }
    }
    if (def.appliesTo === "env") {
      const insert = `env.${def.key}`;
      if (!out.some((c) => c.insert === insert)) {
        out.push({ insert, label: insert, group: "env" });
      }
    }
  }
  for (const stock of document.stocks) {
    out.push({
      insert: `in.${stock.id}`,
      label: `in.${stock.id}`,
      group: "inputs",
    });
  }
  return out;
}
