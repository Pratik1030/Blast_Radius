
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

const parseSource = (source) => parse(source, {
    sourceType: "unambiguous",
    errorRecovery: true,
    plugins: ["jsx", "typescript", "decorators-legacy"],
});

export const analyzeHttpDependencies = (source, sourceFile) => {
    const ast = parseSource(source);
    const dependencies = [];

    traverse(ast, {
        CallExpression({ node }) {
            const callee = node.callee;
            let urlNode;
            let method = "GET";

            if (
                callee.type === "Identifier" &&
                callee.name === "fetch"
            ) {
                urlNode = node.arguments[0];
            } else if (callee.type === "MemberExpression") {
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

export const analyzeDatabaseDependencies = (source, sourceFile) => {
    const ast = parseSource(source);
    const dependencies = [];
    const mongooseNames = new Set();

    traverse(ast, {
        ImportDeclaration({ node }) {
            if (node.source.value !== "mongoose") return;

            for (const specifier of node.specifiers) {
                if (specifier.type === "ImportDefaultSpecifier") {
                    mongooseNames.add(specifier.local.name);
                }
            }
        },

        CallExpression({ node }) {
            const callee = node.callee;

            if (
                callee.type !== "MemberExpression" ||
                callee.computed ||
                callee.property.name !== "connect" ||
                callee.object.type !== "Identifier" ||
                !mongooseNames.has(callee.object.name)
            ) {
                return;
            }

            dependencies.push({
                sourceFile,
                lineNumber: node.loc.start.line,
                technology: "mongodb",
                connection: "mongoose.connect",
            });
        },
    });

    return dependencies;
};
