
import { parse } from "@babel/parser";
import traverseModule from "@babel/traverse";

const traverse = typeof traverseModule === "function"
    ? traverseModule
    : traverseModule.default;

const getStaticString = (node) => {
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

const extractHost = (url) => {
    try {
        return new URL(url).host;
    } catch {
        return null;
    }
};

export const analyzeHttpDependencies = (source, sourceFile) => {
    const ast = parse(source, {
        sourceType: "unambiguous",
        errorRecovery: true,
        plugins: ["jsx", "typescript", "decorators-legacy"],
    });

    const dependencies = [];

    traverse(ast, {
        CallExpression({ node }) {
            const callee = node.callee;
            let urlNode;
            let method = "GET";

            // fetch("https://...")
            if (
                callee.type === "Identifier" &&
                callee.name === "fetch"
            ) {
                urlNode = node.arguments[0];
            }

            // axios.get("https://...")
            else if (callee.type === "MemberExpression") {
                const objectName = callee.object.name;
                const methodName = callee.property.name?.toLowerCase();

                if (
                    objectName === "axios" &&
                    ["get", "post", "put", "patch", "delete"].includes(methodName)
                ) {
                    urlNode = node.arguments[0];
                    method = methodName.toUpperCase();
                }
            }

            if (!urlNode) return;

            const url = getStaticString(urlNode);
            if (!url) return;

            dependencies.push({
                sourceFile,
                lineNumber: node.loc.start.line,
                method,
                url,
                host: extractHost(url),
            });
        },
    });

    return dependencies;
};
