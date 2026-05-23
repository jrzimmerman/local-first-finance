/**
 * `no-number-money` — forbid the TypeScript `number` type on any identifier
 * whose name implies it stores money or another non-cent decimal quantity.
 *
 * Implements PRD §6.11 ("Lint enforcement: Custom ESLint rule forbids `number`
 * on any field whose name matches /(amount|balance|price|cost|fee|value|gain|
 * loss|target|spent|remaining)/i.") and ADR-005.
 *
 * The rule fires on:
 *   - Variable declarations: `const amount: number = ...`
 *   - Function parameters:   `function f(amount: number) {}`
 *   - Class/interface/type members: `amount: number`
 *   - Property signatures:   `{ amount: number }`
 *
 * Recommended type: `Cents` (a `bigint & { __brand: ... }` branded type
 * defined in `@local-first-finance/utils-money`). For non-cent quantities
 * (share counts, prices) the recommended type is `DecimalString`.
 */

import { ESLintUtils } from "@typescript-eslint/utils";
import type { TSESTree } from "@typescript-eslint/utils";

const MONEY_NAME_REGEX =
  /(amount|balance|price|cost|fee|value|gain|loss|target|spent|remaining|minor|principal|interest|escrow)/i;

// The "_minor" suffix is the project's canonical marker for integer cents.
// Tolerate plain "minor" inside compound words too — `original_principal_minor`.

const createRule = ESLintUtils.RuleCreator((name) => `https://example.invalid/rules/${name}`);

export const noNumberMoney = createRule({
  name: "no-number-money",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid the `number` type on identifiers whose name implies money or a non-cent decimal quantity. Use `Cents` (bigint) or `DecimalString` (canonical decimal string) instead.",
    },
    messages: {
      noNumberMoney:
        "Identifier `{{name}}` is typed as `number` but its name implies money or a decimal quantity. Use `Cents` (bigint) or `DecimalString` instead (see PRD §6.11).",
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    function nameMatchesMoney(name: string | undefined): boolean {
      if (!name) return false;
      return MONEY_NAME_REGEX.test(name);
    }

    function annotationIsNumber(ann: TSESTree.TSTypeAnnotation | undefined): boolean {
      if (!ann) return false;
      const t = ann.typeAnnotation;
      return t.type === "TSNumberKeyword";
    }

    function checkIdentifierWithAnnotation(
      idName: string,
      ann: TSESTree.TSTypeAnnotation | undefined,
      reportNode: TSESTree.Node,
    ) {
      if (!nameMatchesMoney(idName)) return;
      if (!annotationIsNumber(ann)) return;
      context.report({
        node: reportNode,
        messageId: "noNumberMoney",
        data: { name: idName },
      });
    }

    return {
      // const/let/var amount: number = ...
      VariableDeclarator(node) {
        if (node.id.type !== "Identifier") return;
        const idName = node.id.name;
        const ann = node.id.typeAnnotation;
        checkIdentifierWithAnnotation(idName, ann, node);
      },

      // function f(amount: number) {}  /  arrow / method params
      "FunctionDeclaration > Identifier, FunctionExpression > Identifier, ArrowFunctionExpression > Identifier"(
        node: TSESTree.Identifier,
      ) {
        // Only fires for params (id with type annotation, parent is a function).
        const ann = node.typeAnnotation;
        checkIdentifierWithAnnotation(node.name, ann, node);
      },

      // Property signatures inside interfaces / type literals
      TSPropertySignature(node) {
        if (node.key.type !== "Identifier") return;
        const idName = node.key.name;
        const ann = node.typeAnnotation;
        checkIdentifierWithAnnotation(idName, ann, node);
      },

      // Class fields and TS parameter properties
      PropertyDefinition(node) {
        if (node.key.type !== "Identifier") return;
        const idName = node.key.name;
        const ann = node.typeAnnotation;
        checkIdentifierWithAnnotation(idName, ann, node);
      },
    };
  },
});

export default noNumberMoney;
