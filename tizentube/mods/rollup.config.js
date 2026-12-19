import { string } from 'rollup-plugin-string';
import terser from '@rollup/plugin-terser';
import { transformAsync } from '@babel/core';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import replace from '@rollup/plugin-replace';
import json from '@rollup/plugin-json';
import { readFileSync } from 'node:fs';

const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

// Two small Babel passes instead of @rollup/plugin-babel, which does not handle Babel 8 / Rollup 5 helpers yet.
// 1. Our own modules: lower syntax, add the core-js polyfills they use, take helpers from @babel/runtime (bundled once).
// 2. The finished bundle (node_modules included): lower syntax again; Babel inlines each helper once for the whole file.
function babelModules({ plugins, presets }) {
    return {
        name: 'tube-babel-modules',
        async transform(code, id) {
            const file = id.split('?')[0];
            if (id.charAt(0) === '\0' || !/\.[cm]?js$/.test(file) || /node_modules/.test(file)) return null;
            const result = await transformAsync(code, {
                filename: file,
                babelrc: false,
                configFile: false,
                sourceType: 'module',
                targets: 'Chrome 47',
                compact: false,
                plugins: [['@babel/plugin-transform-runtime', { moduleName: '@babel/runtime' }], ...plugins],
                presets,
            });
            return result && result.code ? { code: result.code, map: null } : null;
        },
    };
}

function babelBundle({ presets }) {
    return {
        name: 'tube-babel-bundle',
        async renderChunk(code) {
            const result = await transformAsync(code, { babelrc: false, configFile: false, sourceType: 'script', targets: 'Chrome 47', compact: false, presets });
            return result && result.code ? { code: result.code, map: null } : null;
        },
    };
}

export default {
    input: "userScript.js",
    output: { file: "../dist/userScript.js", format: "iife" },
    plugins: [
        json(),
        string({
            include: "**/*.css",
        }),
        // Adds only the core-js polyfills our own code needs on a Chrome 47 TV (Object.values, padStart, ...).
        // Syntax is lowered separately by the output pass below, which also covers node_modules.
        babelModules({
            plugins: [
                ['polyfill-corejs3', {
                    method: 'usage-global',
                    version: '3.46',
                    // Spec-edge fixes and newer APIs our code never touches; each one costs bytes on every TV.
                    exclude: [
                        /^web\.url/, // Chrome 47 has URL natively; only hostname and search are read
                        /^es\.(error\.cause|array\.(concat|slice|splice|map|filter|reduce|index-of|unshift|push)|regexp\.(constructor|exec|test|to-string)|string\.(match|replace|search|split)|iterator\..*|set\..*|json\.stringify|symbol\.description|array\.unscopables\.flat|regexp\.(dot-all|sticky)|reflect\.to-string-tag)$/,
                        /^esnext\./, /^web\.dom-exception\./, /^web\.url-search-params\.(delete|has|size)$/, /^web\.url\.to-json$/,
                    ],
                }],
            ],
            presets: [
                ['@babel/preset-env', {
                    targets: 'Chrome 47',
                    modules: false,
                }],
            ],
        }),
        nodeResolve({
            browser: true,
            preferBuiltins: false,
        }),
        commonjs({
            include: /node_modules/,
            transformMixedEsModules: true,
        }),
        babelBundle({
            presets: [
                ['@babel/preset-env', {
                    targets: 'Chrome 47',
                }],
            ],
        }),
        terser({
            ecma: '5',
            mangle: true,
            compress: { passes: 2 },
            format: { comments: false },
        }),
        replace({
            preventAssignment: true,
            '__TUBE_VERSION__': JSON.stringify(version),
            '\uFFFF': '\u0000',
        })
    ]
};