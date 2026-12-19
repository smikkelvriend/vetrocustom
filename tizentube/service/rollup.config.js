import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import { transformAsync } from '@babel/core';
import replace from '@rollup/plugin-replace';
import json from '@rollup/plugin-json';
import terser from '@rollup/plugin-terser';
import fs from 'fs';

// The service runs on the old Node of a TV, so the finished bundle is lowered to ES5.
// (@rollup/plugin-babel does not support Babel 8 / Rollup 5 helpers, and one pass over the bundle needs no plugin.)
function lowerToEs5() {
    return {
        name: 'lower-to-es5',
        async renderChunk(code) {
            const result = await transformAsync(code, {
                babelrc: false,
                configFile: false,
                sourceType: 'script',
                compact: false,
                targets: 'ie 11',
                presets: ['@babel/preset-env'],
            });
            return { code: result.code, map: null };
        },
    };
}

// Custom Rollup plugin to inject XML content
function injectXmlContent() {
    return {
        name: 'inject-xml-content',
        renderChunk(code) {

            const pattern = /var\s+(\w+)_TEMPLATE\s+=\s+fs(?:\$\d+)?\.readFileSync\(__dirname\s+\+\s+'\/\.\.\/xml\/([^']+)'\s*,\s*'utf8'\);/g;

            const modifiedCode = code.replace(pattern, (match, varName, fileName) => {
                const xmlContent = fs.readFileSync(`node_modules/@patrickkfkan/peer-dial/xml/${fileName}`, 'utf8');
                return `var ${varName}_TEMPLATE = ${JSON.stringify(xmlContent)};`;
            });

            return { code: modifiedCode, map: null };
        }
    };
}

export default {
    input: 'service.js',
    output: {
        file: '../dist/service.js',
        format: 'cjs'
    },
    plugins: [
        injectXmlContent(),
        replace({
            'Gate.prototype.await = function await(callback)': 'Gate.prototype.await = function(callback)',
            'Async.prototype.await = function await(callback)': 'Async.prototype.await = function (callback)',
            delimiters: ['', ''],
        }),
        resolve(),
        json(),
        commonjs(),
        lowerToEs5(),
        terser({ ecma: 5, mangle: true, compress: { passes: 2 }, format: { comments: false } })
    ]
};