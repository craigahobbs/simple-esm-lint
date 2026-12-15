# simple-esm-lint Rules

simple-esm-lint has a fixed set of rules. The only rule setting is the maximum line length (the
`--max-len` command-line option). The rules in the first table find errors - code
that is broken or almost certainly not what was intended. The rules in the second table keep code
readable and consistent.

Every rule is enabled. To turn a rule off for all files, use the `--disable RULE` command-line
option. To turn a rule off in part of a file, use a directive comment:

~~~javascript
// simple-esm-lint-disable-next-line no-eval
eval(code);
~~~

See the [simple-esm-lint README](https://github.com/craigahobbs/simple-esm-lint#readme) for more
about directive comments. See [ESLint rules left out](#url=left-out-eslint-rules.md) for the ESLint
rules that simple-esm-lint doesn't implement, each with the reason.


## Errors

| Rule | Description |
| --- | --- |
| [accessor-pairs](#url=accessor-pairs.md) | Enforce getter and setter pairs in objects and classes |
| [array-callback-return](#url=array-callback-return.md) | Require return values in array method callbacks |
| [consistent-return](#url=consistent-return.md) | Require return statements to either always or never specify values |
| [constructor-super](#url=constructor-super.md) | Require 'super()' calls in constructors of derived classes |
| [eqeqeq](#url=eqeqeq.md) | Require the use of '===' and '!==' |
| [for-direction](#url=for-direction.md) | Enforce a 'for' loop update clause that moves the counter in the right direction |
| [getter-return](#url=getter-return.md) | Enforce return statements in getters |
| [no-async-promise-executor](#url=no-async-promise-executor.md) | Disallow using an async function as a Promise executor |
| [no-caller](#url=no-caller.md) | Disallow the use of 'arguments.caller' or 'arguments.callee' |
| [no-case-declarations](#url=no-case-declarations.md) | Disallow lexical declarations in case clauses |
| [no-class-assign](#url=no-class-assign.md) | Disallow reassigning class members |
| [no-class-call](#url=no-class-call.md) | Disallow calling a class without 'new' |
| [no-compare-neg-zero](#url=no-compare-neg-zero.md) | Disallow comparing against -0 |
| [no-cond-assign](#url=no-cond-assign.md) | Disallow assignment operators in conditional expressions (unless parenthesized) |
| [no-confusing-precedence](#url=no-confusing-precedence.md) | Disallow expressions whose operator precedence is likely misunderstood |
| [no-const-assign](#url=no-const-assign.md) | Disallow reassigning const variables |
| [no-constant-binary-expression](#url=no-constant-binary-expression.md) | Disallow expressions where the operation does not affect the value |
| [no-constant-condition](#url=no-constant-condition.md) | Disallow constant expressions in conditions |
| [no-constructor-return](#url=no-constructor-return.md) | Disallow returning value from constructor |
| [no-control-regex](#url=no-control-regex.md) | Disallow control characters in regular expressions |
| [no-debugger](#url=no-debugger.md) | Disallow the use of 'debugger' |
| [no-dupe-class-members](#url=no-dupe-class-members.md) | Disallow duplicate class members |
| [no-dupe-else-if](#url=no-dupe-else-if.md) | Disallow duplicate conditions in if-else-if chains |
| [no-dupe-keys](#url=no-dupe-keys.md) | Disallow duplicate keys in object literals |
| [no-duplicate-case](#url=no-duplicate-case.md) | Disallow duplicate case labels |
| [no-duplicate-imports](#url=no-duplicate-imports.md) | Disallow duplicate module imports |
| [no-empty](#url=no-empty.md) | Disallow empty block statements |
| [no-empty-character-class](#url=no-empty-character-class.md) | Disallow empty character classes in regular expressions |
| [no-empty-pattern](#url=no-empty-pattern.md) | Disallow empty destructuring patterns |
| [no-eval](#url=no-eval.md) | Disallow the use of 'eval()' |
| [no-ex-assign](#url=no-ex-assign.md) | Disallow reassigning exceptions in catch clauses |
| [no-extend-native](#url=no-extend-native.md) | Disallow extending native types |
| [no-fallthrough](#url=no-fallthrough.md) | Disallow fallthrough of case statements |
| [no-floating-promise](#url=no-floating-promise.md) | Disallow ignoring the promise of a known async function call (missing 'await') |
| [no-func-assign](#url=no-func-assign.md) | Disallow reassigning function declarations |
| [no-global-assign](#url=no-global-assign.md) | Disallow assignments to read-only global variables |
| [no-implied-eval](#url=no-implied-eval.md) | Disallow the use of eval()-like methods ('setTimeout' with a string) |
| [no-import-assign](#url=no-import-assign.md) | Disallow assigning to imported bindings |
| [no-invalid-regexp](#url=no-invalid-regexp.md) | Disallow invalid regular expression strings in 'RegExp' constructors |
| [no-invalid-sort-comparator](#url=no-invalid-sort-comparator.md) | Disallow sort comparators that return a boolean |
| [no-invalid-this](#url=no-invalid-this.md) | Disallow 'this' where it is undefined |
| [no-irregular-whitespace](#url=no-irregular-whitespace.md) | Disallow irregular whitespace |
| [no-loop-func](#url=no-loop-func.md) | Disallow function declarations that contain unsafe references inside loop statements |
| [no-loss-of-precision](#url=no-loss-of-precision.md) | Disallow literal numbers that lose precision |
| [no-misleading-character-class](#url=no-misleading-character-class.md) | Disallow multi-code-point characters in regular expression character classes |
| [no-misleading-indentation](#url=no-misleading-indentation.md) | Disallow statements indented as if they were part of a preceding unbraced body |
| [no-new-func](#url=no-new-func.md) | Disallow 'new Function' |
| [no-new-native-nonconstructor](#url=no-new-native-nonconstructor.md) | Disallow 'new' operators with global non-constructor functions |
| [no-new-wrappers](#url=no-new-wrappers.md) | Disallow 'new' operators with the String, Number, and Boolean objects |
| [no-obj-calls](#url=no-obj-calls.md) | Disallow calling global object properties as functions |
| [no-promise-executor-return](#url=no-promise-executor-return.md) | Disallow returning values from Promise executor functions |
| [no-proto](#url=no-proto.md) | Disallow the use of the `__proto__` property |
| [no-prototype-builtins](#url=no-prototype-builtins.md) | Disallow calling some Object.prototype methods directly on objects |
| [no-redeclare](#url=no-redeclare.md) | Disallow variable redeclaration |
| [no-return-assign](#url=no-return-assign.md) | Disallow assignment operators in return statements (unless parenthesized) |
| [no-script-url](#url=no-script-url.md) | Disallow `javascript:` URLs |
| [no-self-assign](#url=no-self-assign.md) | Disallow assignments where both sides are exactly the same |
| [no-self-compare](#url=no-self-compare.md) | Disallow comparisons where both sides are exactly the same |
| [no-sequences](#url=no-sequences.md) | Disallow comma operators (unless parenthesized) |
| [no-setter-return](#url=no-setter-return.md) | Disallow returning values from setters |
| [no-shadow-restricted-names](#url=no-shadow-restricted-names.md) | Disallow identifiers from shadowing restricted names |
| [no-sparse-arrays](#url=no-sparse-arrays.md) | Disallow sparse arrays |
| [no-tdz](#url=no-tdz.md) | Disallow using a let, const, or class variable before its declaration (temporal dead zone) |
| [no-template-curly-in-string](#url=no-template-curly-in-string.md) | Disallow template literal placeholder syntax in regular strings |
| [no-this-before-super](#url=no-this-before-super.md) | Disallow 'this'/'super' before calling 'super()' in constructors |
| [no-throw-literal](#url=no-throw-literal.md) | Disallow throwing literals as exceptions |
| [no-unassigned-vars](#url=no-unassigned-vars.md) | Disallow let or var variables that are read but never assigned |
| [no-undef](#url=no-undef.md) | Disallow the use of undeclared variables and confusing browser globals |
| [no-unexpected-multiline](#url=no-unexpected-multiline.md) | Disallow confusing multiline expressions |
| [no-unmodified-loop-condition](#url=no-unmodified-loop-condition.md) | Disallow loop conditions whose variables are never modified in the loop |
| [no-unreachable](#url=no-unreachable.md) | Disallow unreachable code |
| [no-unreachable-loop](#url=no-unreachable-loop.md) | Disallow loops with a body that allows only one iteration |
| [no-unresolved-import](#url=no-unresolved-import.md) | Disallow importing modules or names that do not exist |
| [no-unsafe-finally](#url=no-unsafe-finally.md) | Disallow control flow statements in finally blocks |
| [no-unsafe-negation](#url=no-unsafe-negation.md) | Disallow negating the left operand of relational operators ('in', 'instanceof') |
| [no-unsafe-optional-chaining](#url=no-unsafe-optional-chaining.md) | Disallow optional chaining in contexts where the undefined value is not allowed |
| [no-unused-expressions](#url=no-unused-expressions.md) | Disallow unused expressions |
| [no-unused-labels](#url=no-unused-labels.md) | Disallow unused labels |
| [no-unused-private-class-members](#url=no-unused-private-class-members.md) | Disallow unused private class members |
| [no-unused-result](#url=no-unused-result.md) | Disallow calling methods and functions that return a new value without using the result |
| [no-unused-vars](#url=no-unused-vars.md) | Disallow unused variables |
| [no-useless-assignment](#url=no-useless-assignment.md) | Disallow variable assignments when the value is not used |
| [no-useless-backreference](#url=no-useless-backreference.md) | Disallow useless backreferences in regular expressions |
| [prefer-promise-reject-errors](#url=prefer-promise-reject-errors.md) | Require using Error objects as Promise rejection reasons |
| [preserve-caught-error](#url=preserve-caught-error.md) | Disallow losing originally caught error when re-throwing custom errors |
| [radix](#url=radix.md) | Enforce the use of the radix argument when using `parseInt()` |
| [require-yield](#url=require-yield.md) | Require generator functions to contain 'yield' |
| [use-isnan](#url=use-isnan.md) | Require calls to isNaN() when checking for NaN |
| [valid-typeof](#url=valid-typeof.md) | Enforce comparing typeof expressions against valid strings |


## Readability and consistency

| Rule | Description |
| --- | --- |
| [arrow-body-style](#url=arrow-body-style.md) | Require braces around arrow function bodies |
| [camelcase](#url=camelcase.md) | Enforce camelcase naming convention |
| [class-methods-use-this](#url=class-methods-use-this.md) | Enforce that class methods use 'this' |
| [curly](#url=curly.md) | Enforce consistent brace style for all control statements |
| [default-case-last](#url=default-case-last.md) | Enforce `default` clauses in `switch` statements to be last |
| [default-param-last](#url=default-param-last.md) | Enforce default parameters to be last |
| [dot-notation](#url=dot-notation.md) | Enforce dot notation whenever possible |
| [func-name-matching](#url=func-name-matching.md) | Require function names to match the name of the variable or property to which they are assigned |
| [func-style](#url=func-style.md) | Require function declarations instead of function expressions assigned to variables |
| [grouped-accessor-pairs](#url=grouped-accessor-pairs.md) | Require grouped accessor pairs in object literals and classes |
| [id-length](#url=id-length.md) | Enforce minimum and maximum identifier lengths |
| [logical-assignment-operators](#url=logical-assignment-operators.md) | Require or disallow logical assignment operator shorthand |
| [max-len](#url=max-len.md) | Enforce a maximum line length (140 by default) |
| [new-cap](#url=new-cap.md) | Require constructor names to begin with a capital letter |
| [no-array-constructor](#url=no-array-constructor.md) | Disallow `Array` constructors |
| [no-div-regex](#url=no-div-regex.md) | Disallow equal signs explicitly at the beginning of regular expressions |
| [no-else-return](#url=no-else-return.md) | Disallow `else` blocks after `return` statements in `if` statements |
| [no-empty-static-block](#url=no-empty-static-block.md) | Disallow empty static blocks |
| [no-extra-bind](#url=no-extra-bind.md) | Disallow unnecessary calls to `.bind()` |
| [no-extra-boolean-cast](#url=no-extra-boolean-cast.md) | Disallow unnecessary boolean casts |
| [no-labels](#url=no-labels.md) | Disallow labeled statements |
| [no-lone-blocks](#url=no-lone-blocks.md) | Disallow unnecessary nested blocks |
| [no-multi-assign](#url=no-multi-assign.md) | Disallow use of chained assignment expressions |
| [no-multi-str](#url=no-multi-str.md) | Disallow multiline strings |
| [no-new](#url=no-new.md) | Disallow `new` operators outside of assignments or comparisons |
| [no-object-constructor](#url=no-object-constructor.md) | Disallow calls to the `Object` constructor without an argument |
| [no-param-reassign](#url=no-param-reassign.md) | Disallow reassigning function parameters |
| [no-regex-spaces](#url=no-regex-spaces.md) | Disallow multiple spaces in regular expressions |
| [no-shadow](#url=no-shadow.md) | Disallow variable declarations from shadowing variables declared in an outer scope |
| [no-undef-init](#url=no-undef-init.md) | Disallow initializing variables to `undefined` |
| [no-unneeded-ternary](#url=no-unneeded-ternary.md) | Disallow ternary operators when simpler alternatives exist |
| [no-useless-call](#url=no-useless-call.md) | Disallow unnecessary calls to `.call()` and `.apply()` |
| [no-useless-catch](#url=no-useless-catch.md) | Disallow unnecessary `catch` clauses |
| [no-useless-computed-key](#url=no-useless-computed-key.md) | Disallow unnecessary computed property keys in objects and classes |
| [no-useless-concat](#url=no-useless-concat.md) | Disallow unnecessary concatenation of literals or template literals |
| [no-useless-constructor](#url=no-useless-constructor.md) | Disallow unnecessary constructors |
| [no-useless-escape](#url=no-useless-escape.md) | Disallow unnecessary escape characters |
| [no-useless-rename](#url=no-useless-rename.md) | Disallow renaming import, export, and destructured assignments to the same name |
| [no-useless-return](#url=no-useless-return.md) | Disallow redundant return statements |
| [no-var](#url=no-var.md) | Require 'let' or 'const' instead of 'var' |
| [operator-assignment](#url=operator-assignment.md) | Require or disallow assignment operator shorthand where possible |
| [prefer-arrow-callback](#url=prefer-arrow-callback.md) | Require using arrow functions for callbacks |
| [prefer-const](#url=prefer-const.md) | Require 'const' declarations for variables that are never reassigned |
| [prefer-destructuring](#url=prefer-destructuring.md) | Require destructuring from arrays and objects |
| [prefer-exponentiation-operator](#url=prefer-exponentiation-operator.md) | Disallow the use of `Math.pow` in favor of the `**` operator |
| [prefer-numeric-literals](#url=prefer-numeric-literals.md) | Disallow `parseInt()` and `Number.parseInt()` in favor of binary, octal, and hexadecimal literals |
| [prefer-object-has-own](#url=prefer-object-has-own.md) | Disallow use of `Object.prototype.hasOwnProperty.call()` and prefer use of `Object.hasOwn()` |
| [prefer-object-spread](#url=prefer-object-spread.md) | Disallow using `Object.assign` with an object literal as the first argument and prefer the use of object spread instead |
| [prefer-regex-literals](#url=prefer-regex-literals.md) | Disallow use of the `RegExp` constructor in favor of regular expression literals |
| [prefer-rest-params](#url=prefer-rest-params.md) | Require rest parameters instead of `arguments` |
| [prefer-spread](#url=prefer-spread.md) | Require spread operators instead of `.apply()` |
| [prefer-template](#url=prefer-template.md) | Require template literals instead of string concatenation |
| [quotes](#url=quotes.md) | Enforce single quotes (double quotes allowed to avoid escaping) |
| [require-await](#url=require-await.md) | Disallow async functions which have no `await` expression |
| [sort-imports](#url=sort-imports.md) | Enforce sorted import declarations within modules |
| [strict](#url=strict.md) | Require or disallow strict mode directives |
| [symbol-description](#url=symbol-description.md) | Require symbol descriptions |
| [yoda](#url=yoda.md) | Require or disallow "Yoda" conditions |
