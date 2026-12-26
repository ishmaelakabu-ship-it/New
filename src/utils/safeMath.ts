/**
 * Safe recursive-descent arithmetic evaluator (no eval / new Function).
 * Supports +, -, *, /, parentheses, and decimal numbers.
 */
export function evaluateExpression(raw: string): number | null {
  const sanitized = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\s+/g, '');

  if (!sanitized || /[^0-9+\-*/().]/.test(sanitized)) {
    return null;
  }

  let pos = 0;

  const peek = () => sanitized[pos];
  const consume = () => sanitized[pos++];

  function parseExpression(): number {
    let value = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      value = op === '+' ? value + right : value - right;
    }
    return value;
  }

  function parseTerm(): number {
    let value = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        value = value / right;
      } else {
        value = value * right;
      }
    }
    return value;
  }

  function parseFactor(): number {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') throw new Error('Unmatched parenthesis');
      consume();
      return val;
    }
    const start = pos;
    let seenDot = false;
    while (pos < sanitized.length) {
      const ch = sanitized[pos];
      if (ch >= '0' && ch <= '9') {
        pos++;
      } else if (ch === '.' && !seenDot) {
        seenDot = true;
        pos++;
      } else {
        break;
      }
    }
    if (pos === start) throw new Error('Expected number');
    return parseFloat(sanitized.slice(start, pos));
  }

  try {
    const result = parseExpression();
    if (pos !== sanitized.length || !Number.isFinite(result)) {
      return null;
    }
    return Math.round(result * 1e10) / 1e10;
  } catch {
    return null;
  }
}
