const fs = require('fs');
const path = require('path');

require('./helpers/worker_polyfills.js');

/**
 * Reads the rules in a Cloudflare `_headers` file: a path line, then indented
 * `Name: value` lines. Lines starting with `#` are comments.
 */
function parseHeadersFile(text) {
    const rules = {};
    let currentPath = null;

    text.split(/\r?\n/).forEach((line) => {
        if (!line.trim() || line.trim().startsWith('#')) return;

        if (!/^\s/.test(line)) {
            currentPath = line.trim();
            rules[currentPath] = {};
            return;
        }

        const separator = line.indexOf(':');
        if (currentPath === null || separator === -1) {
            throw new Error(`Unexpected line in _headers: ${line}`);
        }
        rules[currentPath][line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
    });

    return rules;
}

describe('Static asset security headers', () => {
    let SECURITY_HEADERS;
    let rules;

    beforeAll(async () => {
        ({ SECURITY_HEADERS } = await import('../worker.mjs'));
        rules = parseHeadersFile(
            fs.readFileSync(path.join(__dirname, '..', 'public', '_headers'), 'utf8')
        );
    });

    // Cloudflare serves files in public/ without running the Worker, so the Worker's
    // headers never reach them. public/_headers is what protects those responses.
    test('public/_headers applies one rule to every static file', () => {
        expect(Object.keys(rules)).toEqual(['/*']);
    });

    test('public/_headers sets the same security headers as the Worker', () => {
        expect(rules['/*']).toEqual({ ...SECURITY_HEADERS });
    });

    test('the Worker still sends every security header on its own responses', async () => {
        const worker = (await import('../worker.mjs')).default;
        const env = {
            ASSETS: { fetch: jest.fn().mockResolvedValue(new Response('content', { status: 200 })) }
        };

        const response = await worker.fetch(new Request('https://example.com/'), env);

        Object.entries(SECURITY_HEADERS).forEach(([name, value]) => {
            expect(response.headers.get(name)).toBe(value);
        });
    });

    test('wrangler serves public/ as the asset directory that _headers lives in', () => {
        const config = fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8');
        expect(config).toMatch(/directory\s*=\s*"\.\/public"/);
    });
});
