import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Catch ERR_REQUIRE_ESM regressions in packages that Vercel's Node serverless runtime
// fails to load when require(esm) is disabled (--no-experimental-require-module).
const checks = [
    [
        'rss-parser (CJS require + entities)',
        () => {
            const Parser = require('rss-parser');
            assert.equal(typeof Parser, 'function');
            new Parser();
        },
    ],
    [
        'sanitize-html (CJS require + htmlparser2 / dom-serializer)',
        () => {
            const sanitizeHtml = require('sanitize-html');
            assert.equal(sanitizeHtml('<p>ok</p>'), '<p>ok</p>');
        },
    ],
    [
        'header-generator (ESM import + validateOptions + browserslist)',
        async () => {
            const { HeaderGenerator, PRESETS } = await import('header-generator');
            const generator = new HeaderGenerator(PRESETS.MODERN_MACOS_CHROME);
            const headers = generator.getHeaders();
            assert.ok(headers['user-agent'], 'Expected generated user-agent header');
        },
    ],
    [
        'cheerio (ESM import)',
        async () => {
            const { load } = await import('cheerio');
            assert.equal(load('<p>ok</p>')('p').text(), 'ok');
        },
    ],
];

for (const [label, run] of checks) {
    await run();
    console.log(`[vercel-cjs-compat] OK: ${label}`);
}
