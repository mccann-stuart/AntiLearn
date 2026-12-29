
require('./helpers/worker_polyfills.js');

describe('Cloudflare Worker Method Restriction', () => {
    let worker;
    let env;
    let mockFetch;

    beforeAll(async () => {
        const workerModule = await import('../worker.mjs');
        worker = workerModule.default;
    });

    beforeEach(() => {
        mockFetch = jest.fn();
        env = {
            ASSETS: {
                fetch: mockFetch
            },
            HOLIDAY_DATA: {
                get: jest.fn().mockResolvedValue(JSON.stringify({ updatedAt: '2026-02-17' }))
            }
        };
    });

    const createRequest = (url, method = 'GET', headers = {}) => new Request(url, { method, headers });
    const createResponse = (body = 'content', headers = {}) => {
        return new Response(body, {
            status: 200,
            statusText: 'OK',
            headers: new Headers(headers)
        });
    };

    test('should allow GET requests', async () => {
        const request = createRequest('https://example.com/data/holidays.json', 'GET');
        mockFetch.mockResolvedValue(createResponse());

        const response = await worker.fetch(request, env);
        expect(response.status).toBe(200);
    });

    test('should allow HEAD requests', async () => {
        const request = createRequest('https://example.com/data/holidays.json', 'HEAD');
        mockFetch.mockResolvedValue(createResponse());

        const response = await worker.fetch(request, env);
        // Currently worker.mjs doesn't specifically handle HEAD differently, so it returns 200.
        expect(response.status).toBe(200);
    });

    test('should reject POST requests with 405', async () => {
        const request = createRequest('https://example.com/data/holidays.json', 'POST');
        mockFetch.mockResolvedValue(createResponse());

        const response = await worker.fetch(request, env);
        expect(response.status).toBe(405);
        expect(response.headers.get('Allow')).toBe('GET, HEAD');
        expect(await response.text()).toBe('Method Not Allowed');
    });

    test('should reject PUT requests with 405', async () => {
        const request = createRequest('https://example.com/data/holidays.json', 'PUT');
        mockFetch.mockResolvedValue(createResponse());

        const response = await worker.fetch(request, env);
        expect(response.status).toBe(405);
    });

    test('should set Cache-Control: no-store on 405 responses', async () => {
        // We use a CSS file here because in the old code, applySecurityHeaders would
        // apply the static CSS Cache-Control headers to a 405 response.
        const request = createRequest('https://example.com/style.css', 'POST');
        mockFetch.mockResolvedValue(createResponse());

        const response = await worker.fetch(request, env);
        expect(response.status).toBe(405);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });

    test('should allow only POST for the manual cron trigger route', async () => {
        const request = createRequest('https://example.com/api/refresh-holidays', 'GET');

        const response = await worker.fetch(request, env, {});

        expect(response.status).toBe(405);
        expect(response.headers.get('Allow')).toBe('POST');
    });

    test('should keep the manual cron trigger off until a refresh token is configured', async () => {
        // Headers a browser on the same site would send must not be enough on their own.
        const request = createRequest(
            'https://example.com/api/refresh-holidays',
            'POST',
            {
                'Origin': 'https://example.com',
                'Sec-Fetch-Site': 'same-origin',
                'X-Holiday-Refresh': 'full-cron',
                'Authorization': 'Bearer anything'
            }
        );
        const ctx = { waitUntil: jest.fn() };

        const response = await worker.fetch(request, env, ctx);

        expect(response.status).toBe(503);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(env.HOLIDAY_DATA.get).not.toHaveBeenCalled();
        expect(ctx.waitUntil).not.toHaveBeenCalled();
    });

    test.each([
        ['no Authorization header', {}],
        ['the wrong token', { 'Authorization': 'Bearer not-the-token' }],
        ['a token that only starts the same', { 'Authorization': 'Bearer test-refresh' }],
        ['a non-Bearer scheme', { 'Authorization': 'Basic test-refresh-token' }]
    ])('should reject a manual cron trigger with %s', async (_label, headers) => {
        env.HOLIDAY_REFRESH_TOKEN = 'test-refresh-token';
        env.HOLIDAY_DATA.put = jest.fn();
        const request = createRequest('https://example.com/api/refresh-holidays', 'POST', headers);
        const ctx = { waitUntil: jest.fn() };

        const response = await worker.fetch(request, env, ctx);

        expect(response.status).toBe(401);
        expect(response.headers.get('WWW-Authenticate')).toBe('Bearer');
        expect(response.headers.get('Cache-Control')).toBe('no-store');
        expect(env.HOLIDAY_DATA.get).not.toHaveBeenCalled();
        expect(env.HOLIDAY_DATA.put).not.toHaveBeenCalled();
        expect(ctx.waitUntil).not.toHaveBeenCalled();
    });

    test('should rate-limit a repeated manual cron trigger', async () => {
        env.HOLIDAY_REFRESH_TOKEN = 'test-refresh-token';
        env.HOLIDAY_DATA.get.mockResolvedValue(JSON.stringify({
            triggeredAt: '2026-07-22T18:00:00.000Z'
        }));
        const request = createRequest(
            'https://example.com/api/refresh-holidays',
            'POST',
            { 'Authorization': 'Bearer test-refresh-token' }
        );
        const ctx = { waitUntil: jest.fn() };

        const response = await worker.fetch(request, env, ctx);

        expect(response.status).toBe(429);
        expect(response.headers.get('Retry-After')).toBe('600');
        expect(ctx.waitUntil).not.toHaveBeenCalled();
    });
});
