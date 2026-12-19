// Finds assignments such as `this.foo = function(){...}` in a function's source and returns the left side and the
// right-hand source text of each (only assignments to a property, `a.b = ...` or `a[b] = ...`). customUI.js uses it to look up which property YouTube's player stores a button list in.
// This is a plain scanner instead of a JavaScript parser: it only has to understand brackets, strings, comments and regular
// expressions, which keeps about 115 KB of parser out of the bundle.

const OPERATORS = ['>>>=', '<<=', '>>=', '**=', '&&=', '||=', '??=', '===', '!==', '=>', '==', '!=', '<=', '>=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '='];
const ASSIGNMENTS = { '>>>=': 1, '<<=': 1, '>>=': 1, '**=': 1, '&&=': 1, '||=': 1, '??=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '&=': 1, '|=': 1, '^=': 1, '=': 1 };
const BEFORE_VALUE = /[(,=:[!&|?{};+\-*%<>~^]/;
const VALUE_WORDS = /(?:^|[^\w$])(?:return|typeof|case|in|of|void|delete|throw|new|else|do|yield|await)$/;
const IDENT = /[\w$]/;
const OPEN = { ')': '(', ']': '[', '}': '{' };

// Returns the source with the inside of strings, template text, comments and regular expressions blanked out, same length,
// so brackets and operators can be found without being fooled by text.
function mask(src) {
    const out = src.split('');
    const blank = (from, to) => {
        for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' ';
    };
    let i = 0;

    function template() {
        // i is just after the opening backtick
        const from = i;
        while (i < src.length) {
            const c = src[i];
            if (c === '\\') i += 2;
            else if (c === '`') {
                blank(from, i);
                i++;
                return;
            } else if (c === '$' && src[i + 1] === '{') {
                blank(from, i);
                i += 2;
                code(true);
                return template();
            } else i++;
        }
    }

    // Walks code; inside a `${ }` it stops at the matching brace.
    function code(inTemplate) {
        let depth = 0;
        let last = '';
        let lastIndex = 0;
        while (i < src.length) {
            const c = src[i];
            if (c === '/' && src[i + 1] === '/') {
                let e = src.indexOf('\n', i);
                if (e < 0) e = src.length;
                blank(i, e);
                i = e;
            } else if (c === '/' && src[i + 1] === '*') {
                let e = src.indexOf('*/', i + 2);
                e = e < 0 ? src.length : e + 2;
                blank(i, e);
                i = e;
            } else if (c === '"' || c === "'") {
                let k = i + 1;
                while (k < src.length && src[k] !== c && src[k] !== '\n') k += src[k] === '\\' ? 2 : 1;
                blank(i + 1, k);
                last = c;
                lastIndex = k;
                i = k + 1;
            } else if (c === '`') {
                i++;
                template();
                last = '`';
                lastIndex = i - 1;
            } else if (c === '/' && (last === '' || BEFORE_VALUE.test(last) || VALUE_WORDS.test(src.slice(Math.max(0, lastIndex - 10), lastIndex + 1)))) {
                let k = i + 1;
                let inClass = false;
                while (k < src.length && src[k] !== '\n') {
                    const d = src[k];
                    if (d === '\\') k += 2;
                    else {
                        if (d === '[') inClass = true;
                        else if (d === ']') inClass = false;
                        else if (d === '/' && !inClass) break;
                        k++;
                    }
                }
                blank(i + 1, k);
                i = k + 1;
                while (i < src.length && /[a-z]/i.test(src[i])) i++;
                last = '/';
                lastIndex = i - 1;
            } else {
                if (c === '{') depth++;
                else if (c === '}') {
                    if (inTemplate && depth === 0) {
                        i++;
                        return;
                    }
                    depth--;
                }
                if (!/\s/.test(c)) {
                    last = c;
                    lastIndex = i;
                }
                i++;
            }
        }
    }

    code(false);
    return out.join('');
}

function matching(masked, closeIndex) {
    const close = masked[closeIndex];
    const open = OPEN[close];
    let depth = 0;
    for (let k = closeIndex; k >= 0; k--) {
        const c = masked[k];
        if (c === close) depth++;
        else if (c === open && --depth === 0) return k;
    }
    return -1;
}

// Start index of the member chain (`a.b[c].d`) that ends just before `end`, or -1.
function chainStart(masked, end) {
    let k = end - 1;
    let start = -1;
    for (;;) {
        while (k >= 0 && /\s/.test(masked[k])) k--;
        if (k < 0) break;
        const c = masked[k];
        if (c === ']' || c === ')') {
            const o = matching(masked, k);
            if (o < 0) break;
            start = o;
            k = o - 1;
            // a group only continues a chain when something it belongs to precedes it
            let p = k;
            while (p >= 0 && /\s/.test(masked[p])) p--;
            if (p < 0 || !(IDENT.test(masked[p]) || masked[p] === ']' || masked[p] === ')')) break;
            continue;
        }
        if (!IDENT.test(c)) break;
        while (k >= 0 && IDENT.test(masked[k])) k--;
        start = k + 1;
        let p = k;
        while (p >= 0 && /\s/.test(masked[p])) p--;
        if (p >= 0 && masked[p] === '.' && masked[p - 1] !== '.') {
            k = p - 1;
            continue;
        }
        break;
    }
    return start;
}

// Index of the bracket that closes the one at `open`.
function closing(masked, open) {
    let depth = 0;
    for (let k = open; k < masked.length; k++) {
        const c = masked[k];
        if (c === '(' || c === '[' || c === '{') depth++;
        else if ((c === ')' || c === ']' || c === '}') && --depth === 0) return k;
    }
    return -1;
}

function rhsEnd(masked, from) {
    let depth = 0;
    let ternary = 0;
    for (let k = from; k < masked.length; k++) {
        const c = masked[k];
        if (c === '(' || c === '[' || c === '{') depth++;
        else if (c === ')' || c === ']' || c === '}') {
            if (--depth < 0) return k;
        } else if (depth === 0) {
            if (c === ',' || c === ';') return k;
            if (c === '?' && masked[k + 1] !== '.' && masked[k + 1] !== '?' && masked[k - 1] !== '?') ternary++;
            else if (c === ':') {
                if (ternary === 0) return k;
                ternary--;
            }
        }
    }
    return masked.length;
}

export function extractAssignedFunctions(code) {
    const masked = mask(code);
    const out = [];
    for (let i = 0; i < masked.length; ) {
        let op = null;
        for (let n = 0; n < OPERATORS.length; n++) {
            if (masked.startsWith(OPERATORS[n], i)) {
                op = OPERATORS[n];
                break;
            }
        }
        if (!op) {
            i++;
            continue;
        }
        if (ASSIGNMENTS[op]) {
            const start = chainStart(masked, i);
            // Only `a.b = ...` and `a[b] = ...`: plain `x = ...` could be a declaration or a default parameter, and nothing reads those.
            if (start >= 0 && /[.\[]/.test(masked.slice(start, i))) {
                let from = i + op.length;
                while (from < masked.length && /\s/.test(masked[from])) from++;
                const to = rhsEnd(masked, from);
                let end = to;
                while (end > from && /\s/.test(masked[end - 1])) end--;
                if (masked[from] === '(' && closing(masked, from) === end - 1) from++, end--;
                if (end > from) out.push({ left: code.slice(start, i).trim(), rhs: code.slice(from, end) });
            }
        }
        i += op.length;
    }
    return out;
}
