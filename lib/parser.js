// Licensed under the MIT License
// https://github.com/craigahobbs/fslint/blob/main/LICENSE

/** @module lib/parser */


/**
 * A JavaScript syntax error
 *
 * @property {number} pos - The source offset of the error
 */
export class ParseError extends Error {
    /**
     * Create a syntax error
     *
     * @param {string} message - The error message
     * @param {number} pos - The source offset of the error
     */
    constructor(message, pos) {
        super(message);
        this.name = 'ParseError';
        this.pos = pos;
    }
}


/**
 * Parse JavaScript source into an ESTree AST
 *
 * @param {string} source - The JavaScript source
 * @param {Object} [options = {}] - The parse options
 * @param {string} [options.sourceType = 'module'] - The source type - 'module' or 'script'
 * @returns {Object} The ESTree Program node, with a "comments" array property
 * @throws {ParseError}
 */
export function parse(source, options = {}) {
    return new Parser(source, options.sourceType === 'script').parseProgram();
}


/**
 * Compute the line start offsets of a source string
 *
 * @param {string} source - The source
 * @returns {number[]} The array of line start offsets
 */
export function getLineStarts(source) {
    const lineStarts = [0];

    // Fast path - only newline line terminators
    if (!/[\r\u2028\u2029]/.test(source)) {
        for (let ix = source.indexOf('\n'); ix !== -1; ix = source.indexOf('\n', ix + 1)) {
            lineStarts.push(ix + 1);
        }
        return lineStarts;
    }

    for (let ix = 0; ix < source.length; ix++) {
        const ch = source.charCodeAt(ix);
        if (ch === 10 || ch === 0x2028 || ch === 0x2029 || (ch === 13 && source.charCodeAt(ix + 1) !== 10)) {
            lineStarts.push(ix + 1);
        }
    }
    return lineStarts;
}


/**
 * Get the line and column of a source offset
 *
 * @param {number[]} lineStarts - The line start offsets array
 * @param {number} pos - The source offset
 * @returns {Object} The location object with 1-based "line" and 0-based "column"
 */
export function getLocation(lineStarts, pos) {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (lineStarts[mid] <= pos) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    return {'line': lo + 1, 'column': pos - lineStarts[lo]};
}


// Keywords and reserved words
const keywords = new Set([
    'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export',
    'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return', 'super',
    'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with'
]);
const strictReserved = new Set(['implements', 'interface', 'let', 'package', 'private', 'protected', 'public', 'static', 'yield']);


// Punctuators by first character, longest first
const punctuators = new Map();
for (const punc of [
    '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '&&=', '||=', '??=',
    '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '<<', '>>',
    '{', '}', '(', ')', '[', ']', ';', ',', '<', '>', '+', '-', '*', '/', '%', '&', '|', '^', '!', '~', '?', ':', '=', '.', '@'
]) {
    const first = punc.charCodeAt(0);
    if (!punctuators.has(first)) {
        punctuators.set(first, []);
    }
    punctuators.get(first).push(punc);
}


// Binary operator precedence
const binaryPrecedence = {
    '??': 1, '||': 1, '&&': 2, '|': 3, '^': 4, '&': 5,
    '==': 6, '!=': 6, '===': 6, '!==': 6,
    '<': 7, '>': 7, '<=': 7, '>=': 7, 'instanceof': 7, 'in': 7,
    '<<': 8, '>>': 8, '>>>': 8, '+': 9, '-': 9, '*': 10, '/': 10, '%': 10, '**': 11
};
const assignOperators = new Set(['=', '+=', '-=', '*=', '/=', '%=', '**=', '<<=', '>>=', '>>>=', '&=', '|=', '^=', '&&=', '||=', '??=']);
const exprStartTypes = new Set([
    'name', 'num', 'bigint', 'string', 'template', 'privateName', '(', '[', '{', '+', '-', '!', '~', '++', '--', '/', '/='
]);
const loopKeywords = new Set(['do', 'for', 'while']);


// Character classes
const rIdStart = /\p{ID_Start}/u;
const rIdContinue = /\p{ID_Continue}/u;
const rSpaceSeparator = /\p{Zs}/u;


function isIdStart(ch) {
    if (ch < 128) {
        return (ch >= 97 && ch <= 122) || (ch >= 65 && ch <= 90) || ch === 36 || ch === 95;
    }
    return rIdStart.test(String.fromCodePoint(ch));
}


function isIdPart(ch) {
    if (ch < 128) {
        return (ch >= 97 && ch <= 122) || (ch >= 65 && ch <= 90) || (ch >= 48 && ch <= 57) || ch === 36 || ch === 95;
    }
    return ch === 0x200c || ch === 0x200d || rIdContinue.test(String.fromCodePoint(ch));
}


// Parse a number literal's text (numeric separators are allowed)
function parseNumber(text) {
    return Number(text.includes('_') ? text.replaceAll('_', '') : text);
}


function isNewline(ch) {
    return ch === 10 || ch === 13 || ch === 0x2028 || ch === 0x2029;
}


function isDigit(ch, radix) {
    if (radix === 16) {
        return (ch >= 48 && ch <= 57) || (ch >= 97 && ch <= 102) || (ch >= 65 && ch <= 70);
    }
    return ch >= 48 && ch < 48 + radix;
}


// Is an expression node a simple assignment target?
function isSimpleTarget(node) {
    return node.type === 'Identifier' || node.type === 'MemberExpression';
}


// Is a node a non-computed key with the given name?
function isKey(node, name) {
    return !node.computed && (
        (node.key.type === 'Identifier' && node.key.name === name) || (node.key.type === 'Literal' && node.key.value === name)
    );
}


/**
 * Collect the identifiers bound by a pattern
 *
 * @param {Object} pattern - The pattern node
 * @param {Object[]} [names = []] - The array to which the Identifier nodes are added
 * @returns {Object[]} The array of Identifier nodes
 */
export function getPatternIdentifiers(pattern, names = []) {
    switch (pattern.type) {
    case 'Identifier':
        names.push(pattern);
        break;
    case 'ObjectPattern':
        for (const prop of pattern.properties) {
            getPatternIdentifiers(prop.type === 'RestElement' ? prop : prop.value, names);
        }
        break;
    case 'ArrayPattern':
        for (const elem of pattern.elements) {
            if (elem !== null) {
                getPatternIdentifiers(elem, names);
            }
        }
        break;
    case 'RestElement':
        getPatternIdentifiers(pattern.argument, names);
        break;
    case 'AssignmentPattern':
        getPatternIdentifiers(pattern.left, names);
        break;
    // no default
    }
    return names;
}


// Destructuring cover-grammar error state
class CoverErrors {
    constructor() {
        this.shorthandAssign = -1;
        this.doubleProto = -1;
    }
}


// Legacy octal escape sequence (in raw string text)
const rLegacyOctalEscape = /(?:^|[^\\])(?:\\\\)*\\(?:0[0-9]|[1-9])/;


// Throw a parse error
function raise(pos, message) {
    throw new ParseError(message, pos);
}


// Create a new node at a source position
function startNodeAt(start) {
    return {'type': '', start, 'end': 0};
}


// Shallow-copy a node
function copyNode(node) {
    return {...node};
}


// Check the parameter count of a getter or setter
function checkAccessorParams(kind, method) {
    const {params} = method;
    if (kind === 'get' && params.length !== 0) {
        raise(method.start, 'Getter must not have any formal parameters');
    }
    if (kind === 'set' && (params.length !== 1 || params[0].type === 'RestElement')) {
        raise(method.start, 'Setter must have exactly one formal parameter');
    }
}


// Raise an error for a cover grammar error (object literal syntax only valid in patterns)
function checkCoverErrors(coverErrors) {
    if (coverErrors.shorthandAssign >= 0) {
        raise(coverErrors.shorthandAssign, 'Shorthand property assignments are valid only in destructuring patterns');
    }
    if (coverErrors.doubleProto >= 0) {
        raise(coverErrors.doubleProto, 'Redefinition of __proto__ property');
    }
}


class Parser {
    constructor(source, isScript) {
        this.src = source;
        this.isModule = !isScript;
        this.strict = this.isModule;
        this.comments = [];

        // Token state
        this.pos = 0;
        this.type = 'eof';
        this.value = null;
        this.start = 0;
        this.end = 0;
        this.lastEnd = 0;
        this.nl = false;
        this.escaped = false;
        this.tmplStart = 0;
        this.tmplEnd = 0;

        // Context state
        this.inFunction = false;
        this.inAsync = this.isModule;
        this.inGenerator = false;
        this.allowSuperProp = false;
        this.allowSuperCall = false;
        this.allowNewTarget = false;
        this.labels = [];
        this.privateScopes = [];
        this.exportedNames = new Set();
        this.noIn = false;
        this.inClassFieldInit = false;
        this.inStaticBlock = false;

        // Hashbang
        if (source.startsWith('#!')) {
            this.pos = 2;
            while (this.pos < source.length && !isNewline(source.charCodeAt(this.pos))) {
                this.pos++;
            }
            this.comments.push({'type': 'Shebang', 'value': source.slice(2, this.pos), 'start': 0, 'end': this.pos});
        }
        this.next();
    }


    //
    // Errors
    //

    unexpected(pos = this.start) {
        if (this.type === 'eof') {
            raise(pos, 'Unexpected end of input');
        }
        raise(pos, `Unexpected token '${this.src.slice(this.start, this.end)}'`);
    }


    //
    // Tokenizer
    //

    next() {
        this.lastEnd = this.end;
        this.nl = false;
        this.escaped = false;
        this.skipSpace();
        this.start = this.pos;
        if (this.pos >= this.src.length) {
            this.type = 'eof';
            this.value = null;
        } else {
            this.readToken(this.src.charCodeAt(this.pos));
        }
        this.end = this.pos;
    }

    saveState() {
        return [this.pos, this.type, this.value, this.start, this.end, this.lastEnd, this.nl, this.escaped, this.comments.length];
    }

    restoreState(state) {
        [this.pos, this.type, this.value, this.start, this.end, this.lastEnd, this.nl, this.escaped, this.comments.length] = state;
    }

    peek() {
        const state = this.saveState();
        this.next();
        const token = {'type': this.type, 'value': this.value, 'nl': this.nl, 'escaped': this.escaped};
        this.restoreState(state);
        return token;
    }

    skipSpace() {
        const {src} = this;
        const srcLength = src.length;
        while (this.pos < srcLength) {
            const ch = src.charCodeAt(this.pos);
            if (ch === 32 || ch === 9) {
                this.pos++;
            } else if (isNewline(ch)) {
                this.pos++;
                this.nl = true;
            } else if (ch === 47) {
                const ch2 = src.charCodeAt(this.pos + 1);
                if (ch2 === 47) {
                    const start = this.pos;
                    this.pos += 2;
                    while (this.pos < srcLength && !isNewline(src.charCodeAt(this.pos))) {
                        this.pos++;
                    }
                    this.comments.push({'type': 'Line', 'value': src.slice(start + 2, this.pos), start, 'end': this.pos});
                } else if (ch2 === 42) {
                    const start = this.pos;
                    const end = src.indexOf('*/', start + 2);
                    if (end === -1) {
                        raise(start, 'Unterminated comment');
                    }
                    const value = src.slice(start + 2, end);
                    if (/[\n\r\u2028\u2029]/.test(value)) {
                        this.nl = true;
                    }
                    this.pos = end + 2;
                    this.comments.push({'type': 'Block', value, start, 'end': this.pos});
                } else {
                    break;
                }
            } else if (!this.isModule && (src.startsWith('<!--', this.pos) ||
                (src.startsWith('-->', this.pos) && (this.nl || this.lastEnd === 0)))) {
                // HTML-like comment (scripts only)
                const start = this.pos;
                while (this.pos < srcLength && !isNewline(src.charCodeAt(this.pos))) {
                    this.pos++;
                }
                this.comments.push({'type': 'Line', 'value': src.slice(start + (ch === 60 ? 4 : 3), this.pos), start, 'end': this.pos});
            } else if (ch === 11 || ch === 12 || ch === 0xa0 || ch === 0xfeff || (ch > 127 && rSpaceSeparator.test(src[this.pos]))) {
                this.pos++;
            } else {
                break;
            }
        }
    }

    readToken(ch) {
        // Identifier or keyword
        if (isIdStart(ch) || ch === 92 || (ch > 127 && isIdStart(this.src.codePointAt(this.pos)))) {
            this.value = this.readWord();
            this.type = 'name';
            return;
        }

        // Number
        const ch2 = this.src.charCodeAt(this.pos + 1);
        if ((ch >= 48 && ch <= 57) || (ch === 46 && ch2 >= 48 && ch2 <= 57)) {
            this.readNumber(ch, ch2);
            return;
        }

        // String
        if (ch === 34 || ch === 39) {
            this.readString(ch);
            return;
        }

        // Template
        if (ch === 96) {
            this.pos++;
            this.readTemplateToken();
            return;
        }

        // Private name
        if (ch === 35) {
            this.pos++;
            const ch3 = this.src.codePointAt(this.pos) ?? 0;
            if (!(isIdStart(ch3) || ch3 === 92)) {
                raise(this.pos - 1, "Unexpected character '#'");
            }
            this.value = this.readWord();
            this.type = 'privateName';
            return;
        }

        // Punctuator (the longest match - every first character is also a punctuator) - "?." followed by a digit is a conditional
        const puncs = punctuators.get(ch);
        if (puncs !== undefined) {
            let ix = 0;
            while (!this.src.startsWith(puncs[ix], this.pos) || (puncs[ix] === '?.' && isDigit(this.src.charCodeAt(this.pos + 2), 10))) {
                ix++;
            }
            const punc = puncs[ix];
            this.pos += punc.length;
            this.type = punc;
            this.value = punc;
            return;
        }

        raise(this.pos, `Unexpected character '${String.fromCodePoint(this.src.codePointAt(this.pos))}'`);
    }

    readWord() {
        const {src} = this;
        let word = '';
        let chunkStart = this.pos;

        // Fast path - ASCII identifier characters (the caller checked the first character)
        let asciiCh = src.charCodeAt(this.pos);
        while (asciiCh < 128 && isIdPart(asciiCh)) {
            asciiCh = src.charCodeAt(++this.pos);
        }

        let first = this.pos === chunkStart;
        for (;;) {
            const ch = src.codePointAt(this.pos);
            if (ch === 92) {
                word += src.slice(chunkStart, this.pos);
                const escStart = this.pos;
                if (src.charCodeAt(this.pos + 1) !== 117) {
                    raise(escStart, 'Expected Unicode escape sequence \\uXXXX');
                }
                this.pos += 2;
                const cp = this.readUnicodeEscape();
                if (!(first ? isIdStart(cp) : isIdPart(cp))) {
                    raise(escStart, 'Invalid Unicode escape');
                }
                word += String.fromCodePoint(cp);
                chunkStart = this.pos;
                this.escaped = true;
            } else if (ch !== undefined && (first ? isIdStart(ch) : isIdPart(ch))) {
                this.pos += ch > 0xffff ? 2 : 1;
            } else {
                break;
            }
            first = false;
        }
        return word + src.slice(chunkStart, this.pos);
    }

    // Read a unicode escape - the position is after the "\u"
    readUnicodeEscape() {
        const {src} = this;
        const start = this.pos;
        if (src.charCodeAt(this.pos) === 123) {
            const end = src.indexOf('}', this.pos);
            const hex = end === -1 ? '' : src.slice(this.pos + 1, end);
            if (!/^[0-9a-fA-F]+$/.test(hex) || parseInt(hex, 16) > 0x10ffff) {
                raise(start - 2, 'Invalid Unicode escape sequence');
            }
            this.pos = end + 1;
            return parseInt(hex, 16);
        }
        const hex = src.slice(this.pos, this.pos + 4);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
            raise(start - 2, 'Invalid Unicode escape sequence');
        }
        this.pos += 4;
        return parseInt(hex, 16);
    }

    // Read digits with numeric separators
    readDigits(radix) {
        const {src} = this;
        const start = this.pos;
        let lastSep = false;
        for (;;) {
            const ch = src.charCodeAt(this.pos);
            if (ch === 95) {
                if (lastSep || this.pos === start) {
                    raise(this.pos, 'Invalid numeric separator');
                }
                lastSep = true;
            } else if (isDigit(ch, radix)) {
                lastSep = false;
            } else {
                break;
            }
            this.pos++;
        }
        if (lastSep) {
            raise(this.pos - 1, 'Invalid numeric separator');
        }
        return this.pos - start;
    }

    readNumber(ch, ch2) {
        const {src} = this;
        const start = this.pos;
        let isBigInt = false;
        let value;

        // Hex, octal, or binary
        const radix = ch === 48 ? {120: 16, 88: 16, 111: 8, 79: 8, 98: 2, 66: 2}[ch2] : undefined;
        if (radix !== undefined) {
            this.pos += 2;
            if (this.readDigits(radix) === 0) {
                raise(start, 'Invalid number');
            }
            if (src.charCodeAt(this.pos) === 110) {
                isBigInt = true;
            } else {
                value = parseNumber(src.slice(start, this.pos));
            }

        // Legacy octal or non-octal decimal integer (e.g. "017", "08")
        } else if (ch === 48 && ch2 >= 48 && ch2 <= 57) {
            if (this.strict) {
                raise(start, 'Octal literal in strict mode');
            }
            this.pos++;
            while (isDigit(src.charCodeAt(this.pos), 10)) {
                this.pos++;
            }
            const digits = src.slice(start, this.pos);
            if (/[89]/.test(digits)) {
                // Non-octal decimal integer - may have a fraction or exponent
                const [suffix] = /^(?:\.[0-9]*)?(?:[eE][+-]?[0-9]+)?/.exec(src.slice(this.pos));
                this.pos += suffix.length;
                value = Number(digits + suffix);
            } else {
                value = parseInt(digits, 8);
            }

        // Decimal
        } else {
            let isInteger = true;
            if (ch === 48 && ch2 === 95) {
                raise(start, 'Numeric separator is not allowed after a leading zero');
            }
            if (ch !== 46) {
                this.readDigits(10);
            }
            if (src.charCodeAt(this.pos) === 46) {
                isInteger = false;
                this.pos++;
                if (isDigit(src.charCodeAt(this.pos), 10)) {
                    this.readDigits(10);
                }
            }
            const chExp = src.charCodeAt(this.pos);
            if (chExp === 101 || chExp === 69) {
                isInteger = false;
                this.pos++;
                const chSign = src.charCodeAt(this.pos);
                if (chSign === 43 || chSign === 45) {
                    this.pos++;
                }
                if (this.readDigits(10) === 0) {
                    raise(start, 'Invalid number');
                }
            }
            if (isInteger && src.charCodeAt(this.pos) === 110) {
                isBigInt = true;
            } else {
                value = parseNumber(src.slice(start, this.pos));
            }
        }

        // BigInt?
        if (isBigInt) {
            const digits = src.slice(start, this.pos).replace(/_/g, '');
            this.pos++;
            this.type = 'bigint';
            this.value = digits;
        } else {
            this.type = 'num';
            this.value = value;
        }

        // Identifier directly after number?
        const chAfter = src.codePointAt(this.pos);
        if (chAfter !== undefined && (isIdStart(chAfter) || isDigit(chAfter, 10))) {
            raise(this.pos, 'Identifier directly after number');
        }
    }

    // Read an escape sequence - the position is after the backslash. Returns null for invalid template escapes.
    readEscape(inTemplate) {
        const {src} = this;
        const escStart = this.pos - 1;
        const ch = src.charCodeAt(this.pos);
        if (Number.isNaN(ch)) {
            raise(escStart, 'Unterminated escape sequence');
        }
        this.pos++;
        switch (ch) {
        case 110: return '\n';
        case 116: return '\t';
        case 114: return '\r';
        case 98: return '\b';
        case 118: return '\v';
        case 102: return '\f';
        case 13:
            if (src.charCodeAt(this.pos) === 10) {
                this.pos++;
            }
            return '';
        case 10:
        case 0x2028:
        case 0x2029:
            return '';
        case 120: {
            const hex = src.slice(this.pos, this.pos + 2);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
                if (inTemplate) {
                    return null;
                }
                raise(escStart, 'Invalid hexadecimal escape sequence');
            }
            this.pos += 2;
            return String.fromCharCode(parseInt(hex, 16));
        }
        case 117: {
            if (inTemplate) {
                try {
                    return String.fromCodePoint(this.readUnicodeEscape());
                } catch {
                    return null;
                }
            }
            return String.fromCodePoint(this.readUnicodeEscape());
        }
        default:
            if (ch >= 48 && ch <= 57) {
                // "\0" not followed by a digit is the null character
                const chNext = src.charCodeAt(this.pos);
                if (ch === 48 && !(chNext >= 48 && chNext <= 57)) {
                    return '\0';
                }
                if (inTemplate) {
                    return null;
                }
                if (this.strict) {
                    raise(
                        escStart,
                        ch >= 56 ? '\\8 and \\9 are not allowed in strict mode' : 'Octal escape sequences are not allowed in strict mode'
                    );
                }
                if (ch >= 56) {
                    return String.fromCharCode(ch);
                }
                const [octal] = /^[0-7]{1,3}/.exec(src.slice(this.pos - 1, this.pos + 2));
                let octalValue = parseInt(octal, 8);
                let octalLength = octal.length;
                if (octalValue > 255) {
                    octalValue >>= 3;
                    octalLength--;
                }
                this.pos += octalLength - 1;
                return String.fromCharCode(octalValue);
            }
            return String.fromCodePoint(src.codePointAt(this.pos - 1)).length === 2
                ? src.slice(this.pos - 1, ++this.pos) : src[this.pos - 1];
        }
    }

    readString(quote) {
        const {src} = this;
        const srcLength = src.length;
        let value = '';
        this.pos++;
        let chunkStart = this.pos;
        for (;;) {
            if (this.pos >= srcLength) {
                raise(this.start, 'Unterminated string constant');
            }
            const ch = src.charCodeAt(this.pos);
            if (ch === quote) {
                break;
            }
            if (ch === 92) {
                value += src.slice(chunkStart, this.pos);
                this.pos++;
                value += this.readEscape(false);
                chunkStart = this.pos;
            } else if (ch === 10 || ch === 13) {
                raise(this.start, 'Unterminated string constant');
            } else {
                this.pos++;
            }
        }
        value += src.slice(chunkStart, this.pos);
        this.pos++;
        this.type = 'string';
        this.value = value;
    }

    // Read a template element - the position is after the "`" or "}"
    readTemplateToken() {
        const {src} = this;
        const srcLength = src.length;
        this.tmplStart = this.pos;
        let cooked = '';
        let chunkStart = this.pos;
        for (;;) {
            if (this.pos >= srcLength) {
                raise(this.start, 'Unterminated template');
            }
            const ch = src.charCodeAt(this.pos);
            if (ch === 96 || (ch === 36 && src.charCodeAt(this.pos + 1) === 123)) {
                this.tmplEnd = this.pos;
                if (cooked !== null) {
                    cooked += src.slice(chunkStart, this.pos).replace(/\r\n?/g, '\n');
                }
                this.pos += ch === 96 ? 1 : 2;
                this.type = 'template';
                this.value = {
                    'raw': src.slice(this.tmplStart, this.tmplEnd).replace(/\r\n?/g, '\n'),
                    cooked,
                    'tail': ch === 96
                };
                return;
            }
            if (ch === 92) {
                if (cooked !== null) {
                    cooked += src.slice(chunkStart, this.pos).replace(/\r\n?/g, '\n');
                }
                this.pos++;
                const escaped = this.readEscape(true);
                cooked = escaped === null || cooked === null ? null : cooked + escaped;
                chunkStart = this.pos;
            } else {
                this.pos++;
            }
        }
    }

    // Re-read the current "/" or "/=" token as a regular expression
    readRegExp() {
        const {src} = this;
        const srcLength = src.length;
        this.pos = this.start + 1;
        let inClass = false;
        for (;;) {
            if (this.pos >= srcLength || isNewline(src.charCodeAt(this.pos))) {
                raise(this.start, 'Unterminated regular expression');
            }
            const ch = src.charCodeAt(this.pos);
            if (ch === 92) {
                this.pos++;
                if (isNewline(src.charCodeAt(this.pos))) {
                    raise(this.start, 'Unterminated regular expression');
                }
            } else if (ch === 91) {
                inClass = true;
            } else if (ch === 93) {
                inClass = false;
            } else if (ch === 47 && !inClass) {
                break;
            }
            this.pos++;
        }
        const pattern = src.slice(this.start + 1, this.pos);
        this.pos++;
        const flagsStart = this.pos;
        while (this.pos < srcLength && isIdPart(src.codePointAt(this.pos))) {
            this.pos++;
        }
        const flags = src.slice(flagsStart, this.pos);
        this.end = this.pos;
        this.type = 'regexp';
        this.value = {pattern, flags};
    }


    //
    // Token helpers
    //

    eat(type) {
        if (this.type === type) {
            this.next();
            return true;
        }
        return false;
    }

    expect(type) {
        if (this.type !== type) {
            this.unexpected();
        }
        this.next();
    }

    isName(name) {
        return this.type === 'name' && this.value === name && !this.escaped;
    }

    eatName(name) {
        if (this.isName(name)) {
            this.next();
            return true;
        }
        return false;
    }

    expectName(name) {
        if (!this.eatName(name)) {
            this.unexpected();
        }
    }

    canInsertSemicolon() {
        return this.type === 'eof' || this.type === '}' || this.nl;
    }

    semicolon() {
        if (!this.eat(';') && !this.canInsertSemicolon()) {
            this.unexpected();
        }
    }

    startsExpr() {
        return exprStartTypes.has(this.type) && !this.isName('in') && !this.isName('instanceof');
    }

    startNode() {
        return {'type': '', 'start': this.start, 'end': 0};
    }

    finishNode(node, type) {
        node.type = type;
        node.end = this.lastEnd;
        return node;
    }

    // Enter a function context - returns the saved context
    enterFunction(isAsync, isGenerator, isArrow, allowSuperProp, allowSuperCall) {
        const saved = [
            this.inFunction, this.inAsync, this.inGenerator, this.allowSuperProp, this.allowSuperCall, this.allowNewTarget, this.labels,
            this.inClassFieldInit, this.inStaticBlock
        ];
        this.inFunction = true;
        this.inAsync = isAsync;
        this.inGenerator = isGenerator;
        if (!isArrow) {
            this.allowSuperProp = allowSuperProp;
            this.allowSuperCall = allowSuperCall;
            this.allowNewTarget = true;
            this.inClassFieldInit = false;
        }
        this.inStaticBlock = false;
        this.labels = [];
        return saved;
    }

    exitFunction(saved) {
        [
            this.inFunction, this.inAsync, this.inGenerator, this.allowSuperProp, this.allowSuperCall, this.allowNewTarget, this.labels,
            this.inClassFieldInit, this.inStaticBlock
        ] = saved;
    }


    //
    // Identifiers
    //

    checkIdentName(name, pos) {
        if (keywords.has(name)) {
            raise(pos, `Unexpected keyword '${name}'`);
        }
        if (this.strict && strictReserved.has(name)) {
            raise(pos, `The keyword '${name}' is reserved`);
        }
        if (name === 'yield' && this.inGenerator) {
            raise(pos, "Cannot use 'yield' as identifier inside a generator");
        }
        if (name === 'await' && this.inStaticBlock) {
            raise(pos, 'Cannot use await in class static initialization block');
        }
        if (name === 'await' && (this.inAsync || this.isModule)) {
            raise(pos, "Cannot use 'await' as identifier inside an async function");
        }
    }

    parseIdent(liberal = false) {
        if (this.type !== 'name') {
            this.unexpected();
        }
        const node = this.startNode();
        node.name = this.value;
        if (!liberal) {
            this.checkIdentName(this.value, this.start);
            if (this.inClassFieldInit && this.value === 'arguments') {
                raise(this.start, "Cannot use 'arguments' in class field initializer");
            }
        }
        this.next();
        return this.finishNode(node, 'Identifier');
    }

    parseBindingIdent() {
        const node = this.parseIdent();
        this.checkBindingName(node);
        return node;
    }

    checkBindingName(node) {
        if (this.strict && (node.name === 'eval' || node.name === 'arguments')) {
            raise(node.start, `Binding '${node.name}' in strict mode`);
        }
    }


    //
    // Program and statements
    //

    parseProgram() {
        const node = startNodeAt(0);
        node.body = [];
        this.parseStatementList(node.body, 'eof', true, null);
        node.sourceType = this.isModule ? 'module' : 'script';
        node.end = this.src.length;
        node.type = 'Program';
        node.comments = this.comments;
        return node;
    }

    // Parse a statement list with directive prologue - returns true if the list contains a "use strict" directive
    parseStatementList(body, endType, allowDirectives, params) {
        let directives = allowDirectives;
        let hasUseStrict = false;
        const oldStrict = this.strict;
        while (this.type !== endType) {
            const stmt = this.parseStatement(endType === 'eof' ? 'top' : 'block');
            if (directives) {
                const {expression} = stmt;
                if (stmt.type === 'ExpressionStatement' && expression.type === 'Literal' &&
                    typeof expression.value === 'string' && !expression.parenthesized) {
                    stmt.directive = this.src.slice(expression.start + 1, expression.end - 1);
                    if (stmt.directive === 'use strict') {
                        hasUseStrict = true;
                        if (params !== null && !params.every((param) => param.type === 'Identifier')) {
                            raise(stmt.start, "Illegal 'use strict' directive in function with non-simple parameter list");
                        }
                        if (!this.strict) {
                            this.strict = true;

                            // Check the preceding directives and the already-read next token for legacy octal syntax
                            for (const prevStmt of [...body, stmt]) {
                                if (rLegacyOctalEscape.test(prevStmt.directive)) {
                                    raise(prevStmt.start, 'Octal escape sequences are not allowed in strict mode');
                                }
                            }
                            const tokenText = this.src.slice(this.start, this.end);
                            if (this.type === 'num' && /^0[0-9]/.test(tokenText)) {
                                raise(this.start, 'Octal literal in strict mode');
                            }
                            if (this.type === 'string' && rLegacyOctalEscape.test(tokenText)) {
                                raise(this.start, 'Octal escape sequences are not allowed in strict mode');
                            }
                        }
                    }
                } else {
                    directives = false;
                }
            }
            body.push(stmt);
        }
        this.strict = oldStrict;
        return hasUseStrict;
    }

    parseStatement(context) {
        const node = this.startNode();
        const isSingle = context === 'sub' || context === 'if' || context === 'label';
        if (this.type === 'name' && !this.escaped) {
            switch (this.value) {
            case 'break':
            case 'continue':
                return this.parseBreakContinue(node, this.value);
            case 'debugger':
                this.next();
                this.semicolon();
                return this.finishNode(node, 'DebuggerStatement');
            case 'do':
            case 'for':
            case 'while':
                return this.parseLoop(node, this.value);
            case 'function':
                // Sloppy-mode function declarations are allowed as "if" statement and labeled statement bodies (Annex B)
                if (isSingle && (context === 'sub' || this.strict || this.peek().type === '*')) {
                    raise(this.start, 'Function declarations are not allowed in a single-statement context');
                }
                return this.parseFunction(node, true, false);
            case 'class':
                if (isSingle) {
                    this.unexpected();
                }
                return this.parseClass(node, true, false);
            case 'if':
                return this.parseIf(node);
            case 'return':
                return this.parseReturn(node);
            case 'switch':
                return this.parseSwitch(node);
            case 'throw':
                return this.parseThrow(node);
            case 'try':
                return this.parseTry(node);
            case 'with':
                return this.parseWith(node);
            case 'var':
            case 'const':
                if (isSingle && this.value === 'const') {
                    raise(this.start, 'Lexical declaration cannot appear in a single-statement context');
                }
                return this.parseVarStatement(node, this.value);
            case 'let':
                if (this.isLetDeclaration()) {
                    if (isSingle) {
                        raise(this.start, 'Lexical declaration cannot appear in a single-statement context');
                    }
                    return this.parseVarStatement(node, 'let');
                }
                break;
            case 'async': {
                const token = this.peek();
                if (token.type === 'name' && token.value === 'function' && !token.nl && !token.escaped) {
                    if (isSingle) {
                        this.unexpected();
                    }
                    this.next();
                    return this.parseFunction(node, true, true, false);
                }
                break;
            }
            case 'import': {
                const {type} = this.peek();
                if (type !== '(' && type !== '.') {
                    if (context !== 'top' || !this.isModule) {
                        raise(this.start, "'import' and 'export' may only appear at the top level");
                    }
                    return this.parseImport(node);
                }
                break;
            }
            case 'export':
                if (context !== 'top' || !this.isModule) {
                    raise(this.start, "'import' and 'export' may only appear at the top level");
                }
                return this.parseExport(node);
            // no default
            }
        }

        if (this.type === '{') {
            return this.parseBlock();
        }
        if (this.eat(';')) {
            return this.finishNode(node, 'EmptyStatement');
        }

        // Expression or labeled statement
        const startType = this.type;
        const expr = this.parseExpression();
        if (startType === 'name' && expr.type === 'Identifier' && this.eat(':')) {
            return this.parseLabeled(node, expr, context === 'sub' || context === 'if' ? 'sub' : 'label');
        }
        node.expression = expr;
        this.semicolon();
        return this.finishNode(node, 'ExpressionStatement');
    }

    isLetDeclaration() {
        if (this.strict) {
            return true;
        }
        const token = this.peek();
        return token.type === '[' || token.type === '{' ||
            (token.type === 'name' && !(token.value === 'in' || token.value === 'instanceof'));
    }

    parseBlock() {
        const node = this.startNode();
        this.expect('{');
        node.body = [];
        while (!this.eat('}')) {
            if (this.type === 'eof') {
                this.unexpected();
            }
            node.body.push(this.parseStatement('block'));
        }
        return this.finishNode(node, 'BlockStatement');
    }

    parseParenExpression() {
        this.expect('(');
        const expr = this.parseExpression();
        this.expect(')');
        return expr;
    }

    parseBreakContinue(node, keyword) {
        this.next();
        if (this.eat(';') || this.canInsertSemicolon()) {
            node.label = null;
        } else if (this.type === 'name') {
            node.label = this.parseIdent();
            this.semicolon();
        } else {
            this.unexpected();
        }
        const isBreak = keyword === 'break';
        const found = this.labels.some((label) => (
            node.label === null
                ? label.kind !== null && (isBreak || label.kind === 'loop')
                : label.name === node.label.name && (isBreak || label.kind === 'loop')
        ));
        if (!found) {
            raise(node.start, `Unsyntactic ${keyword}`);
        }
        return this.finishNode(node, isBreak ? 'BreakStatement' : 'ContinueStatement');
    }

    parseLabeled(node, expr, context) {
        for (const label of this.labels) {
            if (label.name === expr.name) {
                raise(expr.start, `Label '${expr.name}' is already declared`);
            }
        }
        const kind = this.type === 'name' && !this.escaped && loopKeywords.has(this.value) ? 'loop' : null;
        for (let ix = this.labels.length - 1; ix >= 0 && this.labels[ix].statementStart === node.start; ix--) {
            this.labels[ix].statementStart = this.start;
            this.labels[ix].kind = kind;
        }
        this.labels.push({'name': expr.name, kind, 'statementStart': this.start});
        node.body = this.parseStatement(context);
        this.labels.pop();
        node.label = expr;
        return this.finishNode(node, 'LabeledStatement');
    }

    parseLoop(node, keyword) {
        this.next();
        this.labels.push({'name': null, 'kind': 'loop', 'statementStart': node.start});
        let result;
        if (keyword === 'while') {
            node.test = this.parseParenExpression();
            node.body = this.parseStatement('sub');
            result = this.finishNode(node, 'WhileStatement');
        } else if (keyword === 'do') {
            node.body = this.parseStatement('sub');
            this.expectName('while');
            node.test = this.parseParenExpression();
            this.eat(';');
            result = this.finishNode(node, 'DoWhileStatement');
        } else {
            result = this.parseFor(node);
        }
        this.labels.pop();
        return result;
    }

    parseFor(node) {
        let isAwait = false;
        if (this.isName('await')) {
            if (!this.inAsync) {
                this.unexpected();
            }
            isAwait = true;
            this.next();
        }
        this.expect('(');
        if (this.type === ';') {
            if (isAwait) {
                this.unexpected();
            }
            return this.parseForClassic(node, null);
        }

        // Declaration
        if (this.isName('var') || this.isName('const') || (this.isName('let') && this.isLetDeclaration())) {
            const init = this.startNode();
            const kind = this.value;
            this.next();
            this.parseVar(init, kind, true);
            this.finishNode(init, 'VariableDeclaration');
            if ((this.isName('of') || this.isName('in')) && init.declarations.length === 1) {
                const [decl] = init.declarations;
                if (decl.init !== null && (this.isName('of') || this.strict || kind !== 'var' || decl.id.type !== 'Identifier')) {
                    raise(init.start, `for-${this.value} loop variable declaration may not have an initializer`);
                }
                return this.parseForIn(node, init, isAwait);
            }
            if (isAwait) {
                this.unexpected();
            }
            for (const decl of init.declarations) {
                if (decl.init === null && (kind === 'const' || decl.id.type !== 'Identifier')) {
                    raise(decl.end, 'Missing initializer in declaration');
                }
            }
            return this.parseForClassic(node, init);
        }

        // Expression ("async of" is only allowed in for-await)
        const startsWithLet = this.isName('let');
        const coverErrors = new CoverErrors();
        const isAsyncOf = isAwait && this.isName('async') && !this.escaped && this.peek().type === 'name' && this.peek().value === 'of';
        const init = isAsyncOf ? this.parseIdent() : this.parseExpression(true, coverErrors);
        if (this.isName('of') || this.isName('in')) {
            if (startsWithLet && this.isName('of')) {
                raise(init.start, "The left-hand side of a for-of loop may not be 'let'");
            }
            if (init.type === 'ObjectExpression' || init.type === 'ArrayExpression') {
                this.toAssignable(init, false);
            } else {
                this.checkSimpleTarget(init);
            }
            return this.parseForIn(node, init, isAwait);
        }
        checkCoverErrors(coverErrors);
        if (isAwait) {
            this.unexpected();
        }
        return this.parseForClassic(node, init);
    }

    parseForClassic(node, init) {
        node.init = init;
        this.expect(';');
        node.test = this.type === ';' ? null : this.parseExpression();
        this.expect(';');
        node.update = this.type === ')' ? null : this.parseExpression();
        this.expect(')');
        node.body = this.parseStatement('sub');
        return this.finishNode(node, 'ForStatement');
    }

    parseForIn(node, left, isAwait) {
        const isOf = this.isName('of');
        if (isAwait && !isOf) {
            this.unexpected();
        }
        this.next();
        node.left = left;
        node.right = isOf ? this.parseMaybeAssign() : this.parseExpression();
        this.expect(')');
        node.body = this.parseStatement('sub');
        if (isOf) {
            node.await = isAwait;
            return this.finishNode(node, 'ForOfStatement');
        }
        return this.finishNode(node, 'ForInStatement');
    }

    parseIf(node) {
        this.next();
        node.test = this.parseParenExpression();
        node.consequent = this.parseStatement('if');
        node.alternate = this.eatName('else') ? this.parseStatement('if') : null;
        return this.finishNode(node, 'IfStatement');
    }

    parseReturn(node) {
        if (!this.inFunction) {
            raise(this.start, "'return' outside of function");
        }
        this.next();
        if (this.eat(';') || this.canInsertSemicolon()) {
            node.argument = null;
        } else {
            node.argument = this.parseExpression();
            this.semicolon();
        }
        return this.finishNode(node, 'ReturnStatement');
    }

    parseSwitch(node) {
        this.next();
        node.discriminant = this.parseParenExpression();
        node.cases = [];
        this.expect('{');
        this.labels.push({'name': null, 'kind': 'switch', 'statementStart': node.start});
        let sawDefault = false;
        while (!this.eat('}')) {
            const switchCase = this.startNode();
            if (this.eatName('case')) {
                switchCase.test = this.parseExpression();
            } else if (this.isName('default')) {
                if (sawDefault) {
                    raise(this.start, 'Multiple default clauses');
                }
                sawDefault = true;
                this.next();
                switchCase.test = null;
            } else {
                this.unexpected();
            }
            this.expect(':');
            switchCase.consequent = [];
            while (this.type !== '}' && !this.isName('case') && !this.isName('default')) {
                if (this.type === 'eof') {
                    this.unexpected();
                }
                switchCase.consequent.push(this.parseStatement('block'));
            }
            node.cases.push(this.finishNode(switchCase, 'SwitchCase'));
        }
        this.labels.pop();
        return this.finishNode(node, 'SwitchStatement');
    }

    parseThrow(node) {
        this.next();
        if (this.nl) {
            raise(this.lastEnd, 'Illegal newline after throw');
        }
        node.argument = this.parseExpression();
        this.semicolon();
        return this.finishNode(node, 'ThrowStatement');
    }

    parseTry(node) {
        this.next();
        node.block = this.parseBlock();
        node.handler = null;
        if (this.isName('catch')) {
            const clause = this.startNode();
            this.next();
            if (this.eat('(')) {
                clause.param = this.parseBindingAtom();
                this.expect(')');
            } else {
                clause.param = null;
            }
            clause.body = this.parseBlock();
            node.handler = this.finishNode(clause, 'CatchClause');
        }
        node.finalizer = this.eatName('finally') ? this.parseBlock() : null;
        if (node.handler === null && node.finalizer === null) {
            raise(node.start, 'Missing catch or finally clause');
        }
        return this.finishNode(node, 'TryStatement');
    }

    parseWith(node) {
        if (this.strict) {
            raise(this.start, "'with' in strict mode");
        }
        this.next();
        node.object = this.parseParenExpression();
        node.body = this.parseStatement('sub');
        return this.finishNode(node, 'WithStatement');
    }

    parseVarStatement(node, kind) {
        this.next();
        this.parseVar(node, kind, false);
        this.semicolon();
        return this.finishNode(node, 'VariableDeclaration');
    }

    parseVar(node, kind, isFor) {
        node.declarations = [];
        node.kind = kind;
        for (;;) {
            const decl = this.startNode();
            decl.id = this.parseBindingAtom();
            const letIdent = kind === 'var' ? undefined : getPatternIdentifiers(decl.id).find((ident) => ident.name === 'let');
            if (letIdent !== undefined) {
                raise(letIdent.start, "'let' is disallowed as a lexically bound name");
            }
            if (this.eat('=')) {
                decl.init = this.parseMaybeAssign(isFor);
            } else {
                decl.init = null;
                if (!isFor && (kind === 'const' || decl.id.type !== 'Identifier')) {
                    raise(this.lastEnd, 'Missing initializer in declaration');
                }
            }
            node.declarations.push(this.finishNode(decl, 'VariableDeclarator'));
            if (!this.eat(',')) {
                break;
            }
        }
        return node;
    }


    //
    // Binding patterns
    //

    parseBindingAtom() {
        if (this.type === '[') {
            const node = this.startNode();
            this.next();
            node.elements = this.parseBindingList(']', true);
            return this.finishNode(node, 'ArrayPattern');
        }
        if (this.type === '{') {
            return this.parseObjectPattern();
        }
        return this.parseBindingIdent();
    }

    parseBindingList(close, allowEmpty) {
        const elements = [];
        let first = true;
        while (!this.eat(close)) {
            if (first) {
                first = false;
            } else {
                this.expect(',');
            }
            if (allowEmpty && this.type === ',') {
                elements.push(null);
            } else if (this.eat(close)) {
                break;
            } else if (this.type === '...') {
                elements.push(this.parseRestBinding());
                if (this.type === ',') {
                    raise(this.start, 'Comma is not permitted after the rest element');
                }
                this.expect(close);
                break;
            } else {
                elements.push(this.parseBindingElement());
            }
        }
        return elements;
    }

    parseBindingElement() {
        const {start} = this;
        const left = this.parseBindingAtom();
        if (!this.eat('=')) {
            return left;
        }
        const node = startNodeAt(start);
        node.left = left;
        node.right = this.parseMaybeAssign();
        return this.finishNode(node, 'AssignmentPattern');
    }

    parseRestBinding() {
        const node = this.startNode();
        this.next();
        node.argument = this.parseBindingAtom();
        return this.finishNode(node, 'RestElement');
    }

    parseObjectPattern() {
        const node = this.startNode();
        this.next();
        node.properties = [];
        let first = true;
        while (!this.eat('}')) {
            if (first) {
                first = false;
            } else {
                this.expect(',');
                if (this.eat('}')) {
                    break;
                }
            }
            if (this.type === '...') {
                const rest = this.startNode();
                this.next();
                rest.argument = this.parseBindingIdent();
                node.properties.push(this.finishNode(rest, 'RestElement'));
                if (this.type === ',') {
                    raise(this.start, 'Comma is not permitted after the rest element');
                }
                this.expect('}');
                break;
            }
            const prop = this.startNode();
            prop.method = false;
            this.parsePropertyName(prop);
            if (this.eat(':')) {
                prop.shorthand = false;
                prop.value = this.parseBindingElement();
            } else {
                if (prop.computed || prop.key.type !== 'Identifier') {
                    this.unexpected();
                }
                this.checkIdentName(prop.key.name, prop.key.start);
                this.checkBindingName(prop.key);
                prop.shorthand = true;
                prop.value = this.parseMaybeDefault(prop.key.start, copyNode(prop.key));
            }
            prop.kind = 'init';
            node.properties.push(this.finishNode(prop, 'Property'));
        }
        return this.finishNode(node, 'ObjectPattern');
    }

    parseMaybeDefault(start, left) {
        if (!this.eat('=')) {
            return left;
        }
        const node = startNodeAt(start);
        node.left = left;
        node.right = this.parseMaybeAssign();
        return this.finishNode(node, 'AssignmentPattern');
    }


    //
    // Functions and classes
    //

    // Parse a function - the current token is "function"
    parseFunction(node, isStatement, isAsync, idOptional) {
        this.next();
        node.id = null;
        node.expression = false;
        node.generator = this.eat('*');
        node.async = isAsync;
        if (isStatement) {
            if (!(idOptional && this.type === '(')) {
                node.id = this.parseBindingIdent();
            }
        } else if (this.type !== '(') {
            if ((node.generator && this.isName('yield')) || (isAsync && this.isName('await'))) {
                this.unexpected();
            }
            node.id = this.parseBindingIdent();
        }
        const saved = this.enterFunction(isAsync, node.generator, false, false, false);
        this.parseFunctionParams(node);
        this.parseFunctionBody(node, false, false);
        this.exitFunction(saved);
        return this.finishNode(node, isStatement ? 'FunctionDeclaration' : 'FunctionExpression');
    }

    parseFunctionParams(node) {
        this.expect('(');
        node.params = this.parseBindingList(')', false);
    }

    parseFunctionBody(node, isArrow, isMethod) {
        const oldStrict = this.strict;
        if (isArrow && this.type !== '{') {
            node.body = this.parseMaybeAssign(this.noIn);
            node.expression = true;
        } else {
            const body = this.startNode();
            this.expect('{');
            body.body = [];
            if (this.parseStatementList(body.body, '}', true, node.params)) {
                this.strict = true;
            }
            node.body = body;
            this.checkParams(node, isArrow || isMethod);
            this.strict = oldStrict;
            this.next();
            this.finishNode(body, 'BlockStatement');
            return;
        }
        this.checkParams(node, true);
    }

    checkParams(node, noDuplicates) {
        const isSimple = node.params.every((param) => param.type === 'Identifier');
        const names = new Set();
        if (node.id !== null && this.strict) {
            this.checkBindingName(node.id);
        }
        for (const param of node.params) {
            for (const ident of getPatternIdentifiers(param)) {
                this.checkBindingName(ident);
                if (names.has(ident.name) && (noDuplicates || this.strict || !isSimple)) {
                    raise(ident.start, 'Argument name clash');
                }
                names.add(ident.name);
            }
        }
    }

    parseArrow(node, params, isAsync) {
        const saved = this.enterFunction(isAsync, false, true, false);
        node.id = null;
        node.expression = false;
        node.generator = false;
        node.async = isAsync;
        node.params = params;
        this.next();
        this.parseFunctionBody(node, true, false);
        this.exitFunction(saved);
        return this.finishNode(node, 'ArrowFunctionExpression');
    }

    // Parse a method - the current token is "("
    parseMethod(isGenerator, isAsync, allowSuperCall) {
        const node = this.startNode();
        const saved = this.enterFunction(isAsync, isGenerator, false, true, allowSuperCall);
        node.id = null;
        node.expression = false;
        node.generator = isGenerator;
        node.async = isAsync;
        this.parseFunctionParams(node);
        this.parseFunctionBody(node, false, true);
        this.exitFunction(saved);
        return this.finishNode(node, 'FunctionExpression');
    }

    // Parse a class - the current token is "class"
    parseClass(node, isStatement, idOptional) {
        this.next();
        const oldStrict = this.strict;
        this.strict = true;
        node.id = null;
        if (this.type === 'name' && !this.isName('extends')) {
            node.id = this.parseBindingIdent();
        } else if (isStatement && !idOptional) {
            this.unexpected();
        }
        node.superClass = this.eatName('extends') ? this.parseExprSubscripts() : null;
        if (node.superClass?.type === 'ArrowFunctionExpression' && !node.superClass.parenthesized) {
            this.unexpected(node.superClass.body.start);
        }
        const body = this.startNode();
        body.body = [];
        this.expect('{');
        const privateScope = {'declared': new Map(), 'used': []};
        this.privateScopes.push(privateScope);
        let hadConstructor = false;
        while (this.type !== '}') {
            if (this.eat(';')) {
                continue;
            }
            const element = this.parseClassElement(node.superClass !== null);
            if (element.kind === 'constructor') {
                if (hadConstructor) {
                    raise(element.start, 'Duplicate constructor in the same class');
                }
                hadConstructor = true;
            }
            body.body.push(element);
        }
        this.strict = oldStrict;
        this.next();

        // Check private name references
        this.privateScopes.pop();
        const parentScope = this.privateScopes.length !== 0 ? this.privateScopes[this.privateScopes.length - 1] : null;
        for (const ident of privateScope.used) {
            if (!privateScope.declared.has(ident.name)) {
                if (parentScope === null) {
                    raise(ident.start, `Private field '#${ident.name}' must be declared in an enclosing class`);
                }
                parentScope.used.push(ident);
            }
        }

        node.body = this.finishNode(body, 'ClassBody');
        return this.finishNode(node, isStatement ? 'ClassDeclaration' : 'ClassExpression');
    }

    isClassElementNameStart() {
        const {type} = this;
        return type === 'name' || type === 'privateName' || type === 'num' || type === 'string' || type === 'bigint' || type === '[';
    }

    parseClassElement(isDerived) {
        const node = this.startNode();
        let keyName = null;
        let keyStart = 0;
        let isStatic = false;
        let isAsync = false;
        let isGenerator = false;
        let kind = 'method';

        if (this.isName('static')) {
            keyStart = this.start;
            this.next();
            if (this.type === '{') {
                return this.parseStaticBlock(node);
            }
            if (this.isClassElementNameStart() || this.type === '*') {
                isStatic = true;
            } else {
                keyName = 'static';
            }
        }
        if (keyName === null && this.isName('async')) {
            keyStart = this.start;
            this.next();
            if ((this.isClassElementNameStart() || this.type === '*') && !this.nl) {
                isAsync = true;
            } else {
                keyName = 'async';
            }
        }
        if (keyName === null && this.eat('*')) {
            isGenerator = true;
        }
        if (keyName === null && !isAsync && !isGenerator && (this.isName('get') || this.isName('set'))) {
            const accessor = this.value;
            keyStart = this.start;
            this.next();
            if (this.isClassElementNameStart()) {
                kind = accessor;
            } else {
                keyName = accessor;
            }
        }

        // Key
        node.static = isStatic;
        if (keyName !== null) {
            node.computed = false;
            node.key = this.finishNode({'type': '', 'start': keyStart, 'end': 0, 'name': keyName}, 'Identifier');
        } else if (this.type === 'privateName') {
            node.computed = false;
            node.key = this.startNode();
            node.key.name = this.value;
            if (this.value === 'constructor') {
                raise(this.start, "Classes can't have an element named '#constructor'");
            }
            this.next();
            this.finishNode(node.key, 'PrivateIdentifier');
        } else {
            this.parsePropertyName(node);
        }

        // Method
        let result;
        if (this.type === '(' || kind !== 'method' || isGenerator || isAsync) {
            const isConstructor = !isStatic && isKey(node, 'constructor');
            if (isConstructor && (kind !== 'method' || isGenerator || isAsync)) {
                raise(node.key.start, "Constructor can't be a special method");
            }
            if (isStatic && isKey(node, 'prototype')) {
                raise(node.key.start, 'Classes may not have a static property named prototype');
            }
            node.kind = isConstructor ? 'constructor' : kind;
            node.value = this.parseMethod(isGenerator, isAsync, isConstructor && isDerived);
            if (kind !== 'method') {
                checkAccessorParams(kind, node.value);
            }
            result = this.finishNode(node, 'MethodDefinition');

        // Field
        } else {
            if (isKey(node, 'constructor') || (isStatic && isKey(node, 'prototype'))) {
                raise(node.key.start, `Classes can't have a field named '${node.key.name ?? node.key.value}'`);
            }
            if (this.eat('=')) {
                const saved = this.enterFunction(false, false, false, true, false);
                this.inFunction = false;
                this.inClassFieldInit = true;
                node.value = this.parseMaybeAssign();
                this.exitFunction(saved);
            } else {
                node.value = null;
            }
            this.semicolon();
            result = this.finishNode(node, 'PropertyDefinition');
        }

        // Declare private name
        if (node.key.type === 'PrivateIdentifier') {
            const privateScope = this.privateScopes[this.privateScopes.length - 1];
            const privateKind = `${isStatic ? 'static ' : ''}${result.type === 'PropertyDefinition' ? 'field' : kind}`;
            const prevKind = privateScope.declared.get(node.key.name);
            if (prevKind !== undefined && !(
                (prevKind.endsWith('get') && privateKind === prevKind.replace('get', 'set')) ||
                (prevKind.endsWith('set') && privateKind === prevKind.replace('set', 'get'))
            )) {
                raise(node.key.start, `Identifier '#${node.key.name}' has already been declared`);
            }
            privateScope.declared.set(node.key.name, prevKind === undefined ? privateKind : 'accessor-pair');
        }

        return result;
    }

    parseStaticBlock(node) {
        this.next();
        node.body = [];
        const saved = this.enterFunction(false, false, false, true, false);
        this.inFunction = false;
        this.inClassFieldInit = true;
        this.inStaticBlock = true;
        while (!this.eat('}')) {
            if (this.type === 'eof') {
                this.unexpected();
            }
            node.body.push(this.parseStatement('block'));
        }
        this.exitFunction(saved);
        return this.finishNode(node, 'StaticBlock');
    }

    parsePropertyName(prop) {
        if (this.eat('[')) {
            prop.computed = true;
            prop.key = this.parseMaybeAssign();
            this.expect(']');
        } else {
            prop.computed = false;
            const {type} = this;
            if (type === 'num' || type === 'string' || type === 'bigint') {
                prop.key = this.parseLiteral();
            } else if (type === 'name') {
                prop.key = this.parseIdent(true);
            } else {
                this.unexpected();
            }
        }
    }


    //
    // Modules
    //

    addExportedName(name, pos) {
        if (this.exportedNames.has(name)) {
            raise(pos, `Duplicate export '${name}'`);
        }
        this.exportedNames.add(name);
    }

    parseModuleExportName() {
        if (this.type === 'string') {
            const node = this.parseLiteral();
            if (!node.value.isWellFormed()) {
                raise(node.start, 'An export name cannot include a lone surrogate');
            }
            return node;
        }
        return this.parseIdent(true);
    }

    parseModuleSource(node) {
        if (this.type !== 'string') {
            this.unexpected();
        }
        node.source = this.parseLiteral();
        node.attributes = [];
        if (this.isName('with')) {
            this.next();
            this.expect('{');
            const keys = new Set();
            while (!this.eat('}')) {
                const attr = this.startNode();
                attr.key = this.type === 'string' ? this.parseLiteral() : this.parseIdent(true);
                const key = attr.key.name ?? attr.key.value;
                if (keys.has(key)) {
                    raise(attr.key.start, `Duplicate attribute key '${key}'`);
                }
                keys.add(key);
                this.expect(':');
                if (this.type !== 'string') {
                    this.unexpected();
                }
                attr.value = this.parseLiteral();
                node.attributes.push(this.finishNode(attr, 'ImportAttribute'));
                if (this.type !== '}') {
                    this.expect(',');
                }
            }
        }
    }

    parseImport(node) {
        this.next();
        node.specifiers = [];
        if (this.type !== 'string') {
            if (this.type === 'name') {
                const spec = this.startNode();
                spec.local = this.parseBindingIdent();
                node.specifiers.push(this.finishNode(spec, 'ImportDefaultSpecifier'));
                if (!this.eat(',')) {
                    this.expectName('from');
                    this.parseModuleSource(node);
                    this.semicolon();
                    return this.finishNode(node, 'ImportDeclaration');
                }
            }
            if (this.type === '*') {
                const spec = this.startNode();
                this.next();
                this.expectName('as');
                spec.local = this.parseBindingIdent();
                node.specifiers.push(this.finishNode(spec, 'ImportNamespaceSpecifier'));
            } else {
                this.expect('{');
                while (!this.eat('}')) {
                    const spec = this.startNode();
                    spec.imported = this.parseModuleExportName();
                    if (this.eatName('as')) {
                        spec.local = this.parseBindingIdent();
                    } else {
                        if (spec.imported.type === 'Literal') {
                            this.unexpected();
                        }
                        this.checkIdentName(spec.imported.name, spec.imported.start);
                        this.checkBindingName(spec.imported);
                        spec.local = copyNode(spec.imported);
                    }
                    node.specifiers.push(this.finishNode(spec, 'ImportSpecifier'));
                    if (this.type !== '}') {
                        this.expect(',');
                    }
                }
            }
            this.expectName('from');
        }
        this.parseModuleSource(node);
        this.semicolon();
        return this.finishNode(node, 'ImportDeclaration');
    }

    parseExport(node) {
        this.next();

        // export * from 'module'
        if (this.eat('*')) {
            node.exported = null;
            if (this.eatName('as')) {
                node.exported = this.parseModuleExportName();
                this.addExportedName(node.exported.name ?? node.exported.value, node.exported.start);
            }
            this.expectName('from');
            this.parseModuleSource(node);
            this.semicolon();
            return this.finishNode(node, 'ExportAllDeclaration');
        }

        // export default ...
        if (this.isName('default')) {
            this.addExportedName('default', this.start);
            this.next();
            const decl = this.startNode();
            if (this.isName('function')) {
                node.declaration = this.parseFunction(decl, true, false, true);
            } else if (this.isName('class')) {
                node.declaration = this.parseClass(decl, true, true);
            } else if (this.isName('async') && this.peek().value === 'function' && !this.peek().nl) {
                this.next();
                node.declaration = this.parseFunction(decl, true, true, true);
            } else {
                node.declaration = this.parseMaybeAssign();
                this.semicolon();
            }
            return this.finishNode(node, 'ExportDefaultDeclaration');
        }

        // export declaration
        if (this.type === 'name' && ['var', 'let', 'const', 'function', 'class', 'async'].includes(this.value)) {
            node.declaration = this.parseStatement('top');
            if (node.declaration.type === 'VariableDeclaration') {
                for (const decl of node.declaration.declarations) {
                    for (const ident of getPatternIdentifiers(decl.id)) {
                        this.addExportedName(ident.name, ident.start);
                    }
                }
            } else if (node.declaration.type === 'FunctionDeclaration' || node.declaration.type === 'ClassDeclaration') {
                this.addExportedName(node.declaration.id.name, node.declaration.id.start);
            } else {
                this.unexpected(node.declaration.start);
            }
            node.specifiers = [];
            node.source = null;
            node.attributes = [];
            return this.finishNode(node, 'ExportNamedDeclaration');
        }

        // export { ... } [from 'module']
        node.declaration = null;
        node.specifiers = [];
        this.expect('{');
        while (!this.eat('}')) {
            const spec = this.startNode();
            spec.local = this.parseModuleExportName();
            spec.exported = this.eatName('as') ? this.parseModuleExportName() : copyNode(spec.local);
            this.addExportedName(spec.exported.name ?? spec.exported.value, spec.exported.start);
            node.specifiers.push(this.finishNode(spec, 'ExportSpecifier'));
            if (this.type !== '}') {
                this.expect(',');
            }
        }
        if (this.eatName('from')) {
            this.parseModuleSource(node);
        } else {
            for (const spec of node.specifiers) {
                if (spec.local.type === 'Literal') {
                    raise(spec.local.start, 'A string literal cannot be used as an exported binding without `from`');
                }
                this.checkIdentName(spec.local.name, spec.local.start);
            }
            node.source = null;
            node.attributes = [];
        }
        this.semicolon();
        return this.finishNode(node, 'ExportNamedDeclaration');
    }


    //
    // Expressions
    //

    parseExpression(noIn = false, coverErrors = null) {
        const {start} = this;
        const expr = this.parseMaybeAssign(noIn, coverErrors);
        if (this.type !== ',') {
            return expr;
        }
        const node = startNodeAt(start);
        node.expressions = [expr];
        while (this.eat(',')) {
            node.expressions.push(this.parseMaybeAssign(noIn, coverErrors));
        }
        return this.finishNode(node, 'SequenceExpression');
    }

    parseMaybeAssign(noIn = false, coverErrors = null) {
        const oldNoIn = this.noIn;
        this.noIn = noIn;
        const result = this.parseMaybeAssignInner(noIn, coverErrors);
        this.noIn = oldNoIn;
        return result;
    }

    parseMaybeAssignInner(noIn, coverErrors) {
        if (this.inGenerator && this.isName('yield')) {
            return this.parseYield(noIn);
        }

        const ownCoverErrors = coverErrors === null;
        const errors = ownCoverErrors ? new CoverErrors() : coverErrors;
        const {start} = this;
        const left = this.parseMaybeConditional(noIn, errors);
        if (!assignOperators.has(this.type)) {
            if (ownCoverErrors) {
                checkCoverErrors(errors);
            }
            return left;
        }

        // Assignment
        const operator = this.type;
        if (operator === '=') {
            this.toAssignable(left, false);
            if (errors.shorthandAssign >= left.start) {
                errors.shorthandAssign = -1;
            }
            if (errors.doubleProto >= left.start) {
                errors.doubleProto = -1;
            }
        } else {
            this.checkSimpleTarget(left);
        }
        if (ownCoverErrors) {
            checkCoverErrors(errors);
        }
        this.next();
        const node = startNodeAt(start);
        node.operator = operator;
        node.left = left;
        node.right = this.parseMaybeAssign(noIn);
        return this.finishNode(node, 'AssignmentExpression');
    }

    parseYield(noIn) {
        const node = this.startNode();
        this.next();
        if (this.type === ';' || this.canInsertSemicolon() || (this.type !== '*' && !this.startsExpr())) {
            node.delegate = false;
            node.argument = null;
        } else {
            node.delegate = this.eat('*');
            node.argument = this.parseMaybeAssign(noIn);
        }
        return this.finishNode(node, 'YieldExpression');
    }

    parseMaybeConditional(noIn, coverErrors) {
        const {start} = this;
        const expr = this.parseExprOps(noIn, coverErrors);
        if ((expr.type === 'ArrowFunctionExpression' && expr.start === start && !expr.parenthesized) || !this.eat('?')) {
            return expr;
        }
        const node = startNodeAt(start);
        node.test = expr;
        node.consequent = this.parseMaybeAssign();
        this.expect(':');
        node.alternate = this.parseMaybeAssign(noIn);
        return this.finishNode(node, 'ConditionalExpression');
    }

    parseExprOps(noIn, coverErrors) {
        const {start} = this;
        const expr = this.parseMaybeUnary(coverErrors);
        if (expr.type === 'ArrowFunctionExpression' && expr.start === start && !expr.parenthesized) {
            return expr;
        }
        return this.parseExprOp(expr, start, -1, noIn);
    }

    binaryOperator(noIn) {
        const {type} = this;
        if (type === 'name') {
            if (this.escaped || (this.value !== 'instanceof' && (this.value !== 'in' || noIn))) {
                return null;
            }
            return this.value;
        }
        return type in binaryPrecedence ? type : null;
    }

    parseExprOp(left, leftStart, minPrec, noIn) {
        const operator = this.binaryOperator(noIn);
        if (operator === null) {
            return left;
        }
        const prec = binaryPrecedence[operator];
        if (prec <= minPrec) {
            return left;
        }
        if (operator === '**' && !left.parenthesized && (left.type === 'UnaryExpression' || left.type === 'AwaitExpression')) {
            raise(left.start, 'Unary operator used immediately before exponentiation expression');
        }
        this.next();
        const rightStart = this.start;
        const right = this.parseExprOp(this.parseMaybeUnary(null), rightStart, operator === '**' ? prec - 1 : prec, noIn);
        if (right.type === 'PrivateIdentifier') {
            raise(right.start, 'Private identifier can only be left side of binary expression');
        }
        const isLogical = operator === '||' || operator === '&&' || operator === '??';
        if (isLogical) {
            const isCoalesce = operator === '??';
            for (const operand of [left, right]) {
                if (operand.type === 'LogicalExpression' && !operand.parenthesized && (operand.operator === '??') !== isCoalesce) {
                    raise(operand.start, 'Logical expressions and coalesce expressions cannot be mixed. Wrap either by parentheses');
                }
            }
        }
        const node = startNodeAt(leftStart);
        node.left = left;
        node.operator = operator;
        node.right = right;
        this.finishNode(node, isLogical ? 'LogicalExpression' : 'BinaryExpression');
        return this.parseExprOp(node, leftStart, minPrec, noIn);
    }

    parseMaybeUnary(coverErrors) {
        const {start} = this;
        const {type} = this;

        // Await
        if (this.inAsync && this.isName('await')) {
            const node = this.startNode();
            this.next();
            node.argument = this.parseMaybeUnary(null);
            return this.finishNode(node, 'AwaitExpression');
        }

        // Prefix operators
        const isWordOp = type === 'name' && !this.escaped && (this.value === 'typeof' || this.value === 'void' || this.value === 'delete');
        if (isWordOp || type === '!' || type === '~' || type === '+' || type === '-') {
            const node = this.startNode();
            node.operator = this.value;
            node.prefix = true;
            this.next();
            node.argument = this.parseMaybeUnary(null);
            if (node.operator === 'delete') {
                const arg = node.argument;
                if (this.strict && arg.type === 'Identifier') {
                    raise(start, 'Deleting local variable in strict mode');
                }
                const target = arg.type === 'ChainExpression' ? arg.expression : arg;
                if (target.type === 'MemberExpression' && target.property.type === 'PrivateIdentifier') {
                    raise(start, 'Private fields can not be deleted');
                }
            }
            return this.finishNode(node, 'UnaryExpression');
        }
        if (type === '++' || type === '--') {
            const node = this.startNode();
            node.operator = type;
            node.prefix = true;
            this.next();
            node.argument = this.parseMaybeUnary(null);
            this.checkSimpleTarget(node.argument);
            return this.finishNode(node, 'UpdateExpression');
        }

        // Private name in "#x in obj"
        if (type === 'privateName') {
            const node = this.startNode();
            node.name = this.value;
            this.next();
            this.usePrivateName(node);
            if (!this.isName('in')) {
                this.unexpected();
            }
            return this.finishNode(node, 'PrivateIdentifier');
        }

        // Postfix operators
        const expr = this.parseExprSubscripts(coverErrors);
        if ((this.type === '++' || this.type === '--') && !this.nl) {
            this.checkSimpleTarget(expr);
            const node = startNodeAt(start);
            node.operator = this.type;
            node.prefix = false;
            node.argument = expr;
            this.next();
            return this.finishNode(node, 'UpdateExpression');
        }
        return expr;
    }

    usePrivateName(node) {
        if (this.privateScopes.length === 0) {
            raise(node.start, `Private field '#${node.name}' must be declared in an enclosing class`);
        }
        this.privateScopes[this.privateScopes.length - 1].used.push(node);
    }

    parseExprSubscripts(coverErrors = null, forNew = false) {
        const {start} = this;
        const expr = this.parseExprAtom(coverErrors, forNew);
        if (expr.type === 'ArrowFunctionExpression' && !expr.parenthesized) {
            return expr;
        }
        return this.parseSubscripts(expr, start, forNew);
    }

    parseSubscripts(base, start, noCalls) {
        let expr = base;
        let chained = false;
        const maybeAsyncArrow = base.type === 'Identifier' && base.name === 'async' && this.lastEnd === base.end &&
            !this.nl && !noCalls && this.src.slice(base.start, base.end) === 'async';
        for (;;) {
            const optional = this.type === '?.';
            if (optional) {
                if (noCalls) {
                    raise(this.start, 'Optional chaining cannot appear in the callee of new expressions');
                }
                chained = true;
                this.next();
            }
            if (this.eat('[')) {
                const node = startNodeAt(start);
                node.object = expr;
                node.property = this.parseExpression();
                node.computed = true;
                node.optional = optional;
                this.expect(']');
                expr = this.finishNode(node, 'MemberExpression');
            } else if ((optional && this.type !== '(') || this.eat('.')) {
                const node = startNodeAt(start);
                node.object = expr;
                if (this.type === 'privateName') {
                    node.property = this.startNode();
                    node.property.name = this.value;
                    this.next();
                    this.finishNode(node.property, 'PrivateIdentifier');
                    this.usePrivateName(node.property);
                } else {
                    node.property = this.parseIdent(true);
                }
                node.computed = false;
                node.optional = optional;
                expr = this.finishNode(node, 'MemberExpression');
            } else if (!noCalls && this.type === '(') {
                const isAsyncArrow = maybeAsyncArrow && expr === base;
                const coverErrors = new CoverErrors();
                this.next();
                const args = this.parseExprList(')', isAsyncArrow ? coverErrors : null);
                if (isAsyncArrow && this.type === '=>' && !this.nl) {
                    return this.parseArrow(startNodeAt(start), this.toParams(args), true);
                }
                checkCoverErrors(coverErrors);
                const node = startNodeAt(start);
                node.callee = expr;
                node.arguments = args;
                node.optional = optional;
                expr = this.finishNode(node, 'CallExpression');
            } else if (this.type === 'template') {
                if (chained) {
                    raise(this.start, 'Optional chaining cannot appear in the tag of tagged template expressions');
                }
                const node = startNodeAt(start);
                node.tag = expr;
                node.quasi = this.parseTemplate(true);
                expr = this.finishNode(node, 'TaggedTemplateExpression');
            } else {
                break;
            }
        }
        if (chained) {
            const node = startNodeAt(start);
            node.expression = expr;
            return this.finishNode(node, 'ChainExpression');
        }
        return expr;
    }

    parseExprList(close, coverErrors) {
        const elements = [];
        let first = true;
        while (!this.eat(close)) {
            if (first) {
                first = false;
            } else {
                this.expect(',');
                if (this.eat(close)) {
                    break;
                }
            }
            if (close === ']' && this.type === ',') {
                elements.push(null);
            } else if (this.type === '...') {
                const node = this.startNode();
                this.next();
                node.argument = this.parseMaybeAssign(false, coverErrors);
                elements.push(this.finishNode(node, 'SpreadElement'));
            } else {
                elements.push(this.parseMaybeAssign(false, coverErrors));
            }
        }
        return elements;
    }

    parseExprAtom(coverErrors, forNew) {
        const node = this.startNode();
        switch (this.type) {
        case 'name':
            if (!this.escaped) {
                switch (this.value) {
                case 'this':
                    this.next();
                    return this.finishNode(node, 'ThisExpression');
                case 'null':
                case 'true':
                case 'false':
                    node.value = this.value === 'null' ? null : this.value === 'true';
                    node.raw = this.value;
                    this.next();
                    return this.finishNode(node, 'Literal');
                case 'function':
                    return this.parseFunction(node, false, false, false);
                case 'class':
                    return this.parseClass(node, false, false);
                case 'new':
                    return this.parseNew();
                case 'super':
                    return this.parseSuper();
                case 'import':
                    return this.parseImportExpression(forNew);
                case 'async': {
                    const token = this.peek();
                    if (token.type === 'name' && token.value === 'function' && !token.nl && !token.escaped) {
                        this.next();
                        return this.parseFunction(node, false, true, false);
                    }
                    break;
                }
                // no default
                }
            }
            return this.parseIdentOrArrow(node, forNew);
        case 'num':
        case 'string':
        case 'bigint':
            return this.parseLiteral();
        case '/':
        case '/=':
            return this.parseRegExp();
        case '(':
            return this.parseParenAndDistinguish(forNew);
        case '[':
            this.next();
            node.elements = this.parseExprList(']', coverErrors);
            return this.finishNode(node, 'ArrayExpression');
        case '{':
            return this.parseObject(coverErrors);
        case 'template':
            return this.parseTemplate(false);
        default:
            return this.unexpected();
        }
    }

    parseIdentOrArrow(node, forNew) {
        const isAsync = this.isName('async');
        const ident = this.parseIdent();

        // async x => ...
        if (isAsync && this.type === 'name' && !this.nl && !forNew && !this.isName('in') && !this.isName('instanceof')) {
            const param = this.parseBindingIdent();
            if (this.type !== '=>' || this.nl) {
                this.unexpected();
            }
            return this.parseArrow(node, [param], true);
        }

        // x => ...
        if (this.type === '=>' && !this.nl && !forNew) {
            this.checkBindingName(ident);
            return this.parseArrow(node, [ident], false);
        }
        return ident;
    }

    parseLiteral() {
        const node = this.startNode();
        node.value = this.value;
        node.raw = this.src.slice(this.start, this.end);
        if (this.type === 'bigint') {
            node.value = BigInt(this.value);
            node.bigint = String(node.value);
        }
        this.next();
        return this.finishNode(node, 'Literal');
    }

    parseRegExp() {
        const node = this.startNode();
        this.readRegExp();
        const {pattern, flags} = this.value;
        try {
            node.value = new RegExp(pattern, flags);
        } catch (error) {
            raise(this.start, `Invalid regular expression: /${pattern}/${flags}: ${error.message.replace(/^.*: /, '')}`);
        }
        node.raw = this.src.slice(this.start, this.end);
        node.regex = {pattern, flags};
        this.next();
        return this.finishNode(node, 'Literal');
    }

    parseTemplate(isTagged) {
        const node = this.startNode();
        node.expressions = [];
        node.quasis = [];
        for (;;) {
            const {raw, cooked, tail} = this.value;
            if (cooked === null && !isTagged) {
                raise(this.tmplStart, 'Bad escape sequence in untagged template literal');
            }
            const quasi = {'type': 'TemplateElement', 'start': this.tmplStart, 'end': this.tmplEnd, 'value': {raw, cooked}, tail};
            node.quasis.push(quasi);
            this.next();
            if (tail) {
                break;
            }
            node.expressions.push(this.parseExpression());
            if (this.type !== '}') {
                this.unexpected();
            }
            this.readTemplateToken();
            this.end = this.pos;
        }
        return this.finishNode(node, 'TemplateLiteral');
    }

    parseNew() {
        const node = this.startNode();
        const meta = this.parseIdent(true);
        if (this.eat('.')) {
            node.meta = meta;
            node.property = this.parseIdent(true);
            if (node.property.name !== 'target') {
                raise(node.property.start, "The only valid meta property for new is 'new.target'");
            }
            if (!this.allowNewTarget) {
                raise(node.start, "'new.target' can only be used in functions and class static block");
            }
            return this.finishNode(node, 'MetaProperty');
        }
        node.callee = this.parseExprSubscripts(null, true);
        node.arguments = this.eat('(') ? this.parseExprList(')', null) : [];
        return this.finishNode(node, 'NewExpression');
    }

    parseSuper() {
        const node = this.startNode();
        this.next();
        if (this.type === '(') {
            if (!this.allowSuperCall) {
                raise(node.start, "'super' keyword outside a method");
            }
        } else if (this.type === '.' || this.type === '[') {
            if (!this.allowSuperProp) {
                raise(node.start, "'super' keyword outside a method");
            }
        } else {
            this.unexpected();
        }
        return this.finishNode(node, 'Super');
    }

    parseImportExpression(forNew) {
        const node = this.startNode();
        const meta = this.parseIdent(true);
        if (this.eat('.')) {
            node.meta = meta;
            node.property = this.parseIdent(true);
            if (node.property.name !== 'meta') {
                raise(node.property.start, "The only valid meta property for import is 'import.meta'");
            }
            if (!this.isModule) {
                raise(node.start, "Cannot use 'import.meta' outside a module");
            }
            return this.finishNode(node, 'MetaProperty');
        }
        if (forNew || this.type !== '(') {
            this.unexpected();
        }
        this.next();
        node.source = this.parseMaybeAssign();
        node.options = null;
        if (this.eat(',') && this.type !== ')') {
            node.options = this.parseMaybeAssign();
            this.eat(',');
        }
        this.expect(')');
        return this.finishNode(node, 'ImportExpression');
    }

    parseParenAndDistinguish(forNew) {
        const {start} = this;
        this.next();
        const innerStart = this.start;
        const coverErrors = new CoverErrors();
        const items = [];
        let spreadStart = -1;
        let trailingComma = -1;
        let first = true;
        while (this.type !== ')') {
            if (first) {
                first = false;
            } else {
                this.expect(',');
                if (this.type === ')') {
                    trailingComma = this.lastEnd - 1;
                    break;
                }
            }
            if (this.type === '...') {
                spreadStart = this.start;
                items.push(this.parseRestBinding());
                if (this.type === ',') {
                    raise(this.start, 'Comma is not permitted after the rest element');
                }
                break;
            }
            items.push(this.parseMaybeAssign(false, coverErrors));
        }
        const innerEnd = this.lastEnd;
        this.expect(')');

        // Arrow function?
        if (this.type === '=>' && !this.nl && !forNew) {
            return this.parseArrow(startNodeAt(start), this.toParams(items), false);
        }

        if (items.length === 0) {
            this.unexpected(this.lastEnd - 1);
        }
        if (spreadStart !== -1) {
            this.unexpected(spreadStart);
        }
        if (trailingComma !== -1) {
            this.unexpected(trailingComma);
        }
        checkCoverErrors(coverErrors);

        let expr;
        if (items.length > 1) {
            expr = startNodeAt(innerStart);
            expr.expressions = items;
            expr.type = 'SequenceExpression';
            expr.end = innerEnd;
        } else {
            [expr] = items;
        }
        expr.parenthesized = (expr.parenthesized ?? 0) + 1;
        return expr;
    }

    toParams(items) {
        const params = items.map((item) => {
            if (item.type === 'SpreadElement') {
                item.type = 'RestElement';
                item.argument = this.toAssignable(item.argument, true);
                return item;
            }
            return this.toAssignable(item, true);
        });
        const names = new Set();
        for (const param of params) {
            for (const ident of getPatternIdentifiers(param)) {
                this.checkIdentName(ident.name, ident.start);
                this.checkBindingName(ident);
                if (names.has(ident.name)) {
                    raise(ident.start, 'Argument name clash');
                }
                names.add(ident.name);
            }
            if (param.type === 'AssignmentPattern' || param.type === 'ArrayPattern' || param.type === 'ObjectPattern') {
                this.checkNoAwaitYield(param);
            }
        }
        return params;
    }

    // Check that an arrow parameter pattern contains no await or yield expressions
    checkNoAwaitYield(node) {
        if (node === null || typeof node !== 'object') {
            return;
        }
        if (node.type === 'AwaitExpression' || node.type === 'YieldExpression') {
            raise(node.start, `${node.type === 'AwaitExpression' ? 'Await' : 'Yield'} expression cannot be a default value`);
        }
        if (node.type.startsWith('Function') || node.type === 'ArrowFunctionExpression' || node.type.startsWith('Class')) {
            return;
        }
        for (const key of Object.keys(node)) {
            const child = node[key];
            if (Array.isArray(child)) {
                for (const item of child) {
                    this.checkNoAwaitYield(item);
                }
            } else if (child !== null && typeof child === 'object' && typeof child.type === 'string') {
                this.checkNoAwaitYield(child);
            }
        }
    }

    checkSimpleTarget(node) {
        if (!isSimpleTarget(node)) {
            raise(node.start, node.type === 'ChainExpression'
                ? 'Optional chaining cannot appear in left-hand side' : 'Invalid left-hand side in assignment');
        }
        if (node.type === 'Identifier') {
            this.checkBindingName(node);
        }
    }

    // Convert an expression to an assignment or binding pattern
    toAssignable(node, isBinding) {
        switch (node.type) {
        case 'Identifier':
            if (isBinding && node.parenthesized) {
                raise(node.start, 'Invalid destructuring assignment target');
            }
            this.checkBindingName(node);
            break;
        case 'MemberExpression':
            if (isBinding) {
                raise(node.start, 'Invalid destructuring assignment target');
            }
            break;
        case 'ObjectExpression':
            if (node.parenthesized) {
                raise(node.start, 'Invalid destructuring assignment target');
            }
            node.type = 'ObjectPattern';
            node.properties.forEach((prop, ix) => {
                if (prop.type === 'SpreadElement') {
                    prop.type = 'RestElement';
                    if (ix !== node.properties.length - 1 || !isSimpleTarget(prop.argument) || (isBinding && prop.argument.parenthesized)) {
                        raise(prop.argument.start, 'Invalid rest element');
                    }
                    this.toAssignable(prop.argument, isBinding);
                } else {
                    if (prop.kind !== 'init' || prop.method) {
                        raise(prop.key.start, "Object pattern can't contain getter, setter, or method");
                    }
                    prop.value = this.toAssignable(prop.value, isBinding);
                }
            });
            break;
        case 'ArrayExpression':
            if (node.parenthesized) {
                raise(node.start, 'Invalid destructuring assignment target');
            }
            node.type = 'ArrayPattern';
            node.elements.forEach((elem, ix) => {
                if (elem === null) {
                    return;
                }
                if (elem.type === 'SpreadElement') {
                    elem.type = 'RestElement';
                    if (ix !== node.elements.length - 1 || elem.argument.type === 'AssignmentExpression' ||
                        this.src.slice(elem.end, node.end - 1).replace(/\/\*[^]*?\*\/|\/\/.*/g, '').includes(',')) {
                        raise(elem.argument.start, 'Invalid rest element');
                    }
                    elem.argument = this.toAssignable(elem.argument, isBinding);
                } else {
                    node.elements[ix] = this.toAssignable(elem, isBinding);
                }
            });
            break;
        case 'AssignmentExpression':
            if (node.operator !== '=' || node.parenthesized) {
                raise(node.start, 'Invalid destructuring assignment target');
            }
            node.type = 'AssignmentPattern';
            delete node.operator;
            node.left = this.toAssignable(node.left, isBinding);
            break;
        case 'RestElement':
            node.argument = this.toAssignable(node.argument, isBinding);
            break;
        case 'AssignmentPattern':
        case 'ObjectPattern':
        case 'ArrayPattern':
            break;
        default:
            raise(node.start, node.type === 'ChainExpression'
                ? 'Optional chaining cannot appear in left-hand side' : 'Invalid destructuring assignment target');
        }
        return node;
    }

    parseObject(coverErrors) {
        const node = this.startNode();
        this.next();
        node.properties = [];
        let first = true;
        let hasProto = false;
        while (!this.eat('}')) {
            if (first) {
                first = false;
            } else {
                this.expect(',');
                if (this.eat('}')) {
                    break;
                }
            }
            const prop = this.parseObjectProperty(coverErrors);
            if (prop.type === 'Property' && prop.kind === 'init' && !prop.method && !prop.shorthand && isKey(prop, '__proto__')) {
                if (hasProto) {
                    if (coverErrors === null) {
                        raise(prop.key.start, 'Redefinition of __proto__ property');
                    }
                    if (coverErrors.doubleProto < 0) {
                        coverErrors.doubleProto = prop.key.start;
                    }
                }
                hasProto = true;
            }
            node.properties.push(prop);
        }
        return this.finishNode(node, 'ObjectExpression');
    }

    isPropertyNameStart() {
        const {type} = this;
        return type === 'name' || type === 'num' || type === 'string' || type === 'bigint' || type === '[';
    }

    parseObjectProperty(coverErrors) {
        const prop = this.startNode();
        if (this.type === '...') {
            this.next();
            prop.argument = this.parseMaybeAssign(false, coverErrors);
            return this.finishNode(prop, 'SpreadElement');
        }

        let keyName = null;
        let keyStart = 0;
        let isAsync = false;
        let isGenerator = false;
        let kind = 'init';
        if (this.isName('async')) {
            keyStart = this.start;
            this.next();
            if (!this.nl && (this.isPropertyNameStart() || this.type === '*')) {
                isAsync = true;
            } else {
                keyName = 'async';
            }
        }
        if (keyName === null && this.eat('*')) {
            isGenerator = true;
        }
        if (keyName === null && !isAsync && !isGenerator && (this.isName('get') || this.isName('set'))) {
            const accessor = this.value;
            keyStart = this.start;
            this.next();
            if (this.isPropertyNameStart()) {
                kind = accessor;
            } else {
                keyName = accessor;
            }
        }
        if (keyName !== null) {
            prop.computed = false;
            prop.key = this.finishNode({'type': '', 'start': keyStart, 'end': 0, 'name': keyName}, 'Identifier');
        } else {
            this.parsePropertyName(prop);
        }

        prop.kind = kind;
        if (kind !== 'init') {
            prop.method = false;
            prop.shorthand = false;
            prop.value = this.parseMethod(false, false, false);
            checkAccessorParams(kind, prop.value);
        } else if (isAsync || isGenerator || this.type === '(') {
            prop.method = true;
            prop.shorthand = false;
            prop.value = this.parseMethod(isGenerator, isAsync, false);
        } else if (this.eat(':')) {
            prop.method = false;
            prop.shorthand = false;
            prop.value = this.parseMaybeAssign(false, coverErrors);
        } else if (!prop.computed && prop.key.type === 'Identifier') {
            prop.method = false;
            prop.shorthand = true;
            this.checkIdentName(prop.key.name, prop.key.start);
            if (this.type === '=') {
                if (coverErrors === null) {
                    this.unexpected();
                }
                if (coverErrors.shorthandAssign < 0) {
                    coverErrors.shorthandAssign = this.start;
                }
                prop.value = this.parseMaybeDefault(prop.key.start, copyNode(prop.key));
            } else {
                prop.value = copyNode(prop.key);
            }
        } else {
            this.unexpected();
        }
        return this.finishNode(prop, 'Property');
    }
}
