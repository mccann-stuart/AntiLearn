require('./helpers/worker_polyfills.js');

describe('CDN Cache Poisoning Prevention', () => {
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
            }
        };
    });

    const createRequest = (url, method = 'GET') => new Request(url, { method });
    const createResponse = (body = 'content', status = 200, headers = {}) => {
        return new Response(body, {
            status,
            statusText: status === 200 ? 'OK' : 'Error',
            headers: new Headers(headers)
        });
    };

    test('should explicitly set Cache-Control: no-store for error responses (e.g. 404), even with static file extensions', async () => {
        const request = createRequest('https://example.com/missing.css');
        mockFetch.mockResolvedValue(createResponse('Not Found', 404));

        const response = await worker.fetch(request, env);

        expect(response.status).toBe(404);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });

    test('should explicitly set Cache-Control: no-store for error responses (e.g. 500), even with static file extensions', async () => {
        const request = createRequest('https://example.com/broken.js');
        mockFetch.mockResolvedValue(createResponse('Internal Server Error', 500));

        const response = await worker.fetch(request, env);

        expect(response.status).toBe(500);
        expect(response.headers.get('Cache-Control')).toBe('no-store');
    });
});