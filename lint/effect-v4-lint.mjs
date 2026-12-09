// Oxlint JS plugin for standards/effect-v4.md: the bans oxlint has no built-in rule for.
// Load it through `jsPlugins` in .oxlintrc.json. The path there is relative to that config file.
const MESSAGES = {
  "no-throw": "Do not throw. Fail with `return yield* new TaggedError({...})`. See effect-v4.md section 2.3.",
  "no-then": "No .then() chains in Effect code. Use Effect.map / Effect.flatMap or yield*. See effect-v4.md section 2.8.",
  "no-await": "No await in Effect code. yield* an Effect instead. See effect-v4.md section 2.8.",
};

const isMemberCall = (callee, name) =>
  callee?.type === "MemberExpression" && callee.property?.name === name;

const rules = {
  "no-throw": {
    meta: { type: "problem", schema: [], messages: {} },
    create(context) {
      return {
        ThrowStatement(node) {
          context.report({ node, message: MESSAGES["no-throw"] });
        },
      };
    },
  },
  "no-then": {
    meta: { type: "problem", schema: [], messages: {} },
    create(context) {
      return {
        CallExpression(node) {
          if (isMemberCall(node.callee, "then")) {
            context.report({ node: node.callee, message: MESSAGES["no-then"] });
          }
        },
      };
    },
  },
  "no-await": {
    meta: { type: "problem", schema: [], messages: {} },
    create(context) {
      return {
        AwaitExpression(node) {
          context.report({ node, message: MESSAGES["no-await"] });
        },
      };
    },
  },
};

export default {
  meta: { name: "effect-v4" },
  rules,
};
