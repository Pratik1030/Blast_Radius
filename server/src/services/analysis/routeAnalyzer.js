
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";

const traverse = typeof traverseModule === "function"
    ? traverseModule
    : traverseModule.default;

const HTTP_METHODS = new Set([
    "get",
    "post",
    "put",
    "patch",
    "delete",
    "options",
    "head",
]);

const getStaticValue = (node) => {
    if (node?.type === "StringLiteral") {
        return node.value;
    }

    if (
        node?.type === "TemplateLiteral" &&
        node.expressions.length === 0
    ) {
        return node.quasis[0].value.cooked;
    }

    return null;
};

export const analyzeExpressRoutes = (source, sourceFile) => {
    const ast = parse(source, {
        sourceType: "unambiguous",
        errorRecovery: true,
        plugins: ["jsx", "typescript", "decorators-legacy"],
    });

    const endpoints = [];

    traverse(ast, {
        CallExpression({ node }) {
            const callee = node.callee;

            if (callee.type !== "MemberExpression") return;

            const method = callee.computed
                ? getStaticValue(callee.property)
                : callee.property.name;

            if (!HTTP_METHODS.has(method?.toLowerCase())) return;

            let pathNode;

            // Handles app.get("/users") and router.post("/users")
            if (callee.object.type !== "CallExpression") {
                pathNode = node.arguments[0];
            } 
            // Handles app.route("/users").get(...)
            else {
                const routeCall = callee.object;
                const routeCallee = routeCall.callee;

                if (
                    routeCallee.type !== "MemberExpression" ||
                    routeCallee.property.name !== "route"
                ) return;

                pathNode = routeCall.arguments[0];
            }

            const routePath = getStaticValue(pathNode);

            if (!routePath || !routePath.startsWith("/")) return;

            endpoints.push({
                method: method.toUpperCase(),
                path: routePath,
                sourceFile,
                lineNumber: node.loc.start.line,
                hasTests: false,
            });
        },
    });

    return endpoints;
};
