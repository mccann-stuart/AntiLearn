let normalizeCalendarific;
let normalizeTallyfy;
let mergeHolidayLists;
let buildHolidayDataset;
let fetchCalendarificHolidays;
let requireCalendarificSuccessRate;

beforeAll(async () => {
    const mod = await import('../scripts/update_holidays.mjs');
    ({
        normalizeCalendarific,
        normalizeTallyfy,
        mergeHolidayLists,
        buildHolidayDataset,
        fetchCalendarificHolidays,
        requireCalendarificSuccessRate
    } = mod);
});

describe('Holiday Data Normalization', () => {
    describe('normalizeCalendarific', () => {
        test('should return empty array for null or non-array input', () => {
            expect(normalizeCalendarific(null)).toEqual([]);
            expect(normalizeCalendarific(undefined)).toEqual([]);
            expect(normalizeCalendarific({})).toEqual([]);
        });

        test('should normalize valid holiday objects', () => {
            const input = [
                {
                    date: { iso: '2025-01-01T00:00:00Z' },
                    name: 'New Year',
                    type: ['National holiday']
                },
                {
                    date: { iso: '2025-12-25' },
                    name: 'Christmas',
                    type: 'Religious'
                }
            ];
            const expected = [
                { date: '2025-01-01', name: 'New Year', type: 'National holiday', source: 'calendarific' },
                { date: '2025-12-25', name: 'Christmas', type: 'Religious', source: 'calendarific' }
            ];
            expect(normalizeCalendarific(input)).toEqual(expected);
        });

        test('should filter out invalid dates', () => {
            const input = [
                { date: { iso: 'invalid-date' }, name: 'Bad Date' },
                { date: { iso: '2025-02-29' }, name: 'Impossible Date' },
                { date: null, name: 'No Date' },
                { date: { iso: '2025-01-01' }, name: 'Good Date' }
            ];
            const expected = [
                { date: '2025-01-01', name: 'Good Date', type: 'national', source: 'calendarific' }
            ];
            expect(normalizeCalendarific(input)).toEqual(expected);
        });

        test('should handle missing name or type with defaults', () => {
            const input = [
                { date: { iso: '2025-05-01' } }
            ];
            const expected = [
                { date: '2025-05-01', name: 'Holiday', type: 'national', source: 'calendarific' }
            ];
            expect(normalizeCalendarific(input)).toEqual(expected);
        });
    });

    describe('normalizeTallyfy', () => {
        test('should return empty array for null or non-array input', () => {
            expect(normalizeTallyfy(null)).toEqual([]);
            expect(normalizeTallyfy(undefined)).toEqual([]);
        });

        test('should normalize valid holiday objects', () => {
            const input = [
                { date: '2025-01-01', name: 'New Year', type: 'National' }
            ];
            const expected = [
                { date: '2025-01-01', name: 'New Year', type: 'National', source: 'tallyfy' }
            ];
            expect(normalizeTallyfy(input)).toEqual(expected);
        });

        test('should filter out invalid dates', () => {
            const input = [
                { date: 'invalid', name: 'Bad Date' },
                { date: '2025-02-29', name: 'Impossible Date' },
                { date: '2025-01-01', name: 'Good Date' }
            ];
            const expected = [
                { date: '2025-01-01', name: 'Good Date', type: 'national', source: 'tallyfy' }
            ];
            expect(normalizeTallyfy(input)).toEqual(expected);
        });
    });

    describe('mergeHolidayLists', () => {
        test('should merge non-overlapping lists and sort by date', () => {
            const list1 = [{ date: '2025-01-01', name: 'A', source: 's1' }];
            const list2 = [{ date: '2025-01-02', name: 'B', source: 's2' }];
            const merged = mergeHolidayLists(list1, list2);
            expect(merged).toHaveLength(2);
            expect(merged[0].date).toBe('2025-01-01');
            expect(merged[1].date).toBe('2025-01-02');
        });

        test('should prefer first list (Calendarific) for overlaps', () => {
            const list1 = [{ date: '2025-01-01', name: 'A', source: 's1' }];
            const list2 = [{ date: '2025-01-01', name: 'B', source: 's2' }];
            const merged = mergeHolidayLists(list1, list2);
            expect(merged).toHaveLength(1);
            expect(merged[0].name).toBe('A');
            expect(merged[0].source).toBe('s1');
            expect(merged[0].sourceAlt).toBe('s2');
        });

        test('should handle empty lists', () => {
            const list1 = [{ date: '2025-01-01', name: 'A' }];
            expect(mergeHolidayLists(list1, [])).toEqual(list1);
            expect(mergeHolidayLists([], list1)).toEqual(list1);
            expect(mergeHolidayLists([], [])).toEqual([]);
        });
    });
});

describe('update_holidays.mjs', () => {
    let originalConsoleError;
    let originalConsoleLog;
    let originalFetch;
    let consoleErrorMock;
    let consoleLogMock;
    let originalEnvValues;
    const apiKeyEnvKeys = [
        'calendarific',
        'CALENDARIFIC_API_KEY',
        'CALENDARIFIC_KEY',
        'CALENDARIFIC'
    ];

    beforeEach(() => {
        consoleErrorMock = jest.fn();
        consoleLogMock = jest.fn();
        originalConsoleError = console.error;
        originalConsoleLog = console.log;
        console.error = consoleErrorMock;
        console.log = consoleLogMock;

        originalFetch = global.fetch;
        global.fetch = jest.fn();

        originalEnvValues = {};
        apiKeyEnvKeys.forEach((key) => {
            originalEnvValues[key] = process.env[key];
            process.env[key] = 'secret-api-key-123';
        });
    });

    afterEach(() => {
        console.error = originalConsoleError;
        console.log = originalConsoleLog;
        global.fetch = originalFetch;
        apiKeyEnvKeys.forEach((key) => {
            if (typeof originalEnvValues[key] === 'undefined') {
                delete process.env[key];
            } else {
                process.env[key] = originalEnvValues[key];
            }
        });
    });

    test('buildHolidayDataset should redact API key from error logs when fetch fails', async () => {
        const apiKey = 'secret-api-key-123';
        const leakedUrl = `https://calendarific.com/api/v2/holidays?api_key=${apiKey}&country=QA&year=2024`;

        global.fetch.mockImplementation(() => {
            return Promise.reject(new Error(`Request to ${leakedUrl} failed`));
        });

        await buildHolidayDataset();

        expect(consoleErrorMock).toHaveBeenCalled();

        const errorCalls = consoleErrorMock.mock.calls.map(args => args.join(' '));
        const combinedErrors = errorCalls.join('\n');

        expect(combinedErrors).not.toContain(apiKey);
    });

    test('buildHolidayDataset should redact API key even if error object string conversion leaks it', async () => {
        const apiKey = 'secret-api-key-123';

        const errorWithSecret = {
            toString: () => `Error: Failed to fetch ${apiKey}`
        };

        global.fetch.mockImplementation(() => {
            return Promise.reject(errorWithSecret);
        });

        await buildHolidayDataset();

        const errorCalls = consoleErrorMock.mock.calls.map(args => args.join(' '));
        const combinedErrors = errorCalls.join('\n');

        expect(combinedErrors).not.toContain(apiKey);
    });

    test('fetchCalendarificHolidays logs and propagates the HTTP status', async () => {
        const logger = { error: jest.fn() };
        const fetchJsonMock = jest.fn().mockRejectedValue(
            new Error('Request failed with status 429')
        );

        await expect(fetchCalendarificHolidays('secret-api-key-123', 'US', 2026, {
            fetchJson: fetchJsonMock,
            logger
        })).rejects.toThrow('Calendarific fetch failed: Request failed with status 429');

        expect(logger.error).toHaveBeenCalledWith(
            expect.stringContaining('Request failed with status 429')
        );
        expect(logger.error.mock.calls.flat().join(' ')).not.toContain('secret-api-key-123');
    });

    test('requireCalendarificSuccessRate rejects a degraded dataset before publication', () => {
        const degradedDataset = {
            sources: {
                calendarific: {
                    requests: {
                        expected: 330,
                        attempted: 330,
                        succeeded: 0,
                        failed: 330,
                        skipped: 0
                    },
                    successRate: 0
                }
            }
        };

        expect(() => requireCalendarificSuccessRate(degradedDataset)).toThrow(
            'below the 90.0% publication threshold. Existing KV dataset retained.'
        );
    });

    test('buildHolidayDataset merges U.S. national baseline with state overlays once per year', async () => {
        const year = 2026;
        let usNationalRequestCount = 0;

        const fetchJsonMock = jest.fn(async (urlString) => {
            const url = new URL(urlString);

            if (url.hostname === 'calendarific.com') {
                const countryCode = url.searchParams.get('country');
                const location = url.searchParams.get('location');

                if (countryCode === 'US' && !location) {
                    usNationalRequestCount += 1;
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-01-01` }, name: 'New Year', type: ['national'] },
                                { date: { iso: `${year}-07-04` }, name: 'Independence Day', type: ['national'] }
                            ]
                        }
                    };
                }

                if (countryCode === 'US' && location === 'us-ca') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-01-01` }, name: 'New Year Override', type: ['local'] },
                                { date: { iso: `${year}-03-31` }, name: 'Cesar Chavez Day', type: ['local'] }
                            ]
                        }
                    };
                }

                if (countryCode === 'CA') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-07-01` }, name: 'Canada Day', type: ['national'] }
                            ]
                        }
                    };
                }

                return { response: { holidays: [] } };
            }

            if (url.hostname === 'tallyfy.com') {
                if (url.pathname.endsWith(`/US/${year}.json`)) {
                    return {
                        holidays: [
                            { date: `${year}-11-26`, name: 'Thanksgiving', type: 'national' }
                        ]
                    };
                }
                return { holidays: [] };
            }

            throw new Error(`Unexpected URL: ${urlString}`);
        });

        const dataset = await buildHolidayDataset({
            fetchJson: fetchJsonMock,
            apiKey: 'secret-api-key-123',
            logger: console,
            years: [year]
        });

        expect(dataset.sources.calendarific.requests).toEqual({
            expected: 55,
            attempted: 55,
            succeeded: 55,
            failed: 0,
            skipped: 0
        });
        expect(dataset.sources.calendarific.successRate).toBe(1);

        expect(usNationalRequestCount).toBe(1);
        expect(dataset.locations.CA.years[String(year)]).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ date: `${year}-07-01`, name: 'Canada Day' })
            ])
        );

        const californiaHolidays = dataset.locations['US-CA'].years[String(year)];
        const californiaNewYear = californiaHolidays.find((holiday) => holiday.date === `${year}-01-01`);

        expect(californiaNewYear.name).toBe('New Year Override');
        expect(californiaHolidays.filter((holiday) => holiday.date === `${year}-01-01`)).toHaveLength(1);
        expect(californiaHolidays).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ date: `${year}-03-31`, name: 'Cesar Chavez Day' }),
                expect.objectContaining({ date: `${year}-11-26`, name: 'Thanksgiving' })
            ])
        );
        expect(californiaHolidays).toEqual(expect.arrayContaining([
            expect.objectContaining({ date: `${year}-06-19`, name: 'Juneteenth National Independence Day' }),
            expect.objectContaining({ date: `${year}-09-07`, name: 'Labor Day' })
        ]));
    });

    test('buildHolidayDataset keeps U.S. national holidays when a state overlay fetch fails', async () => {
        const year = 2026;

        const fetchJsonMock = jest.fn(async (urlString) => {
            const url = new URL(urlString);

            if (url.hostname === 'calendarific.com') {
                const countryCode = url.searchParams.get('country');
                const location = url.searchParams.get('location');

                if (countryCode === 'US' && !location) {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-01-01` }, name: 'New Year', type: ['national'] }
                            ]
                        }
                    };
                }

                if (countryCode === 'US' && location === 'us-tx') {
                    throw new Error('Texas overlay failed');
                }

                return { response: { holidays: [] } };
            }

            if (url.hostname === 'tallyfy.com') {
                if (url.pathname.endsWith(`/US/${year}.json`)) {
                    return {
                        holidays: [
                            { date: `${year}-11-26`, name: 'Thanksgiving', type: 'national' }
                        ]
                    };
                }
                return { holidays: [] };
            }

            throw new Error(`Unexpected URL: ${urlString}`);
        });

        const dataset = await buildHolidayDataset({
            fetchJson: fetchJsonMock,
            apiKey: 'secret-api-key-123',
            logger: console,
            years: [year]
        });

        expect(dataset.sources.calendarific.requests).toEqual({
            expected: 55,
            attempted: 55,
            succeeded: 54,
            failed: 1,
            skipped: 0
        });
        expect(dataset.sources.calendarific.successRate).toBe(54 / 55);

        const texasHolidays = dataset.locations['US-TX'].years[String(year)];
        expect(texasHolidays).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ date: `${year}-01-01`, name: 'New Year' }),
                expect.objectContaining({ date: `${year}-11-26`, name: 'Thanksgiving' }),
                expect.objectContaining({ date: `${year}-12-25`, name: 'Christmas Day' })
            ])
        );
    });

    test('buildHolidayDataset supplies federal holidays when U.S. providers return empty future years', async () => {
        const year = 2027;
        const fetchJsonMock = jest.fn().mockResolvedValue({
            response: { holidays: [] },
            holidays: []
        });

        const dataset = await buildHolidayDataset({
            fetchJson: fetchJsonMock,
            apiKey: 'secret-api-key-123',
            logger: console,
            years: [year]
        });
        const missouriHolidays = dataset.locations['US-MO'].years[String(year)];

        expect(dataset.sources.calendarific.successRate).toBe(1);
        expect(missouriHolidays).toHaveLength(12);
        expect(missouriHolidays).toEqual(expect.arrayContaining([
            expect.objectContaining({ date: '2027-01-01', name: "New Year's Day" }),
            expect.objectContaining({ date: '2027-07-05', name: 'Independence Day' }),
            expect.objectContaining({ date: '2027-12-24', name: 'Christmas Day' }),
            expect.objectContaining({ date: '2027-12-31', name: "New Year's Day" })
        ]));
    });

    test('buildHolidayDataset excludes Canadian and U.S. non-holiday observances and religious dates while preserving Gulf religious holidays', async () => {
        const year = 2026;
        const requestedTypes = {};

        const fetchJsonMock = jest.fn(async (urlString) => {
            const url = new URL(urlString);

            if (url.hostname === 'calendarific.com') {
                const countryCode = url.searchParams.get('country');
                const location = url.searchParams.get('location') || '';
                const typeParam = url.searchParams.get('type');
                requestedTypes[location || countryCode] = typeParam;

                if (countryCode === 'QA') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-03-20` }, name: 'Eid al-Fitr', type: ['Muslim'], primary_type: 'Muslim' }
                            ]
                        }
                    };
                }

                if (countryCode === 'CA') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-02-02` }, name: 'Groundhog Day', type: ['Observance'], primary_type: 'Observance', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-02-16` }, name: 'Family Day', type: ['Common local holiday'], primary_type: 'Common local holiday', locations: 'ON, BC, AB', states: [{ abbrev: 'ON' }] },
                                { date: { iso: `${year}-02-18` }, name: 'Ash Wednesday', type: ['Christian'], primary_type: 'Christian', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-04-03` }, name: 'Good Friday', type: ['Christian', 'National holiday'], primary_type: 'Statutory Holiday', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-04-06` }, name: 'Easter Monday (Federal Public Service)', type: ['National holiday'], primary_type: 'National holiday', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-07-01` }, name: 'Canada Day', type: ['National holiday'], primary_type: 'National holiday', locations: 'All', states: 'All' }
                            ]
                        }
                    };
                }

                if (countryCode === 'US' && !location) {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-02-18` }, name: 'Ash Wednesday', type: ['Christian'], primary_type: 'Christian', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-04-15` }, name: 'Tax Day', type: ['Observance'], primary_type: 'Observance', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-09-21` }, name: 'Yom Kippur', type: ['Hebrew'], primary_type: 'Hebrew', locations: 'All', states: 'All' },
                                { date: { iso: `${year}-12-25` }, name: 'Christmas Day', type: ['Christian', 'National holiday'], primary_type: 'Federal Holiday', locations: 'All', states: 'All' }
                            ]
                        }
                    };
                }

                if (countryCode === 'US' && location === 'us-ca') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-02-04` }, name: 'Rosa Parks Day', type: ['Local observance'], primary_type: 'Local observance' },
                                { date: { iso: `${year}-03-31` }, name: 'Cesar Chavez Day', type: ['Local holiday'], primary_type: 'State holiday' },
                                { date: { iso: `${year}-04-03` }, name: 'Good Friday (half day)', type: ['Local holiday'], primary_type: 'Half-day' },
                                { date: { iso: `${year}-05-22` }, name: 'Harvey Milk Day', type: ['Local observance'], primary_type: 'Local observance' }
                            ]
                        }
                    };
                }

                if (countryCode === 'US' && location === 'us-tx') {
                    return {
                        response: {
                            holidays: [
                                { date: { iso: `${year}-03-31` }, name: 'Cesar Chavez Day', type: ['Local holiday'], primary_type: 'Optional holiday' },
                                { date: { iso: `${year}-04-03` }, name: 'Good Friday', type: ['Christian', 'Local holiday'], primary_type: 'State holiday' }
                            ]
                        }
                    };
                }

                return { response: { holidays: [] } };
            }

            if (url.hostname === 'tallyfy.com') {
                if (url.pathname.endsWith(`/US/${year}.json`)) {
                    return {
                        holidays: [
                            {
                                date: `${year}-07-04`,
                                observed_date: `${year}-07-03`,
                                is_observed_shifted: true,
                                name: 'Independence Day',
                                type: 'national'
                            }
                        ]
                    };
                }
                return { holidays: [] };
            }

            throw new Error(`Unexpected URL: ${urlString}`);
        });

        const dataset = await buildHolidayDataset({
            fetchJson: fetchJsonMock,
            apiKey: 'secret-api-key-123',
            logger: console,
            years: [year]
        });

        expect(requestedTypes.QA).toBe('national,religious');
        expect(requestedTypes.CA).toBe('national');
        expect(requestedTypes.US).toBe('national');
        expect(requestedTypes['us-ca']).toBe('local');
        expect(requestedTypes['us-tx']).toBe('local');

        expect(dataset.locations.QA.years[String(year)]).toEqual([
            expect.objectContaining({ date: `${year}-03-20`, name: 'Eid al-Fitr', type: 'Muslim' })
        ]);

        const canadaHolidays = dataset.locations.CA.years[String(year)];
        expect(canadaHolidays.map((h) => h.date)).toEqual([`${year}-04-03`, `${year}-07-01`]);
        expect(canadaHolidays.find((h) => h.date === `${year}-04-03`).type).toBe('National holiday');

        const californiaHolidays = dataset.locations['US-CA'].years[String(year)];
        const californiaDates = californiaHolidays.map((h) => h.date);
        expect(californiaDates).toContain(`${year}-03-31`);
        expect(californiaDates).toContain(`${year}-07-03`);
        expect(californiaDates).toContain(`${year}-12-25`);
        expect(californiaDates).not.toContain(`${year}-02-04`);
        expect(californiaDates).not.toContain(`${year}-02-18`);
        expect(californiaDates).not.toContain(`${year}-04-03`);
        expect(californiaDates).not.toContain(`${year}-04-15`);
        expect(californiaDates).not.toContain(`${year}-05-22`);
        expect(californiaDates).not.toContain(`${year}-07-04`);
        expect(californiaDates).not.toContain(`${year}-09-21`);
        expect(californiaHolidays.find((h) => h.date === `${year}-12-25`).type).toBe('National holiday');

        const texasHolidays = dataset.locations['US-TX'].years[String(year)];
        const texasDates = texasHolidays.map((h) => h.date);
        expect(texasDates).toContain(`${year}-04-03`);
        expect(texasDates).not.toContain(`${year}-03-31`);
        expect(texasHolidays.find((h) => h.date === `${year}-04-03`).type).toBe('Local holiday');
    });

    test('normalizeTallyfy uses observed_date when shifted and filters cross-year dates for the requested year', () => {
        const normalized2027 = normalizeTallyfy([
            {
                date: '2027-12-25',
                observed_date: '2027-12-27',
                is_observed_shifted: true,
                name: 'Christmas Day',
                type: 'national'
            }
        ], { countryCode: 'CA', scope: 'national', year: 2027 });

        expect(normalized2027).toEqual([
            { date: '2027-12-27', name: 'Christmas Day', type: 'national', source: 'tallyfy' }
        ]);

        const normalized2028 = normalizeTallyfy([
            {
                date: '2028-01-01',
                observed_date: '2027-12-31',
                is_observed_shifted: true,
                name: "New Year's Day",
                type: 'national'
            },
            {
                date: '2028-01-17',
                observed_date: '2028-01-17',
                is_observed_shifted: false,
                name: 'Martin Luther King Jr. Day',
                type: 'national'
            }
        ], { countryCode: 'US', scope: 'national', year: 2028 });

        expect(normalized2028).toEqual([
            { date: '2028-01-17', name: 'Martin Luther King Jr. Day', type: 'national', source: 'tallyfy' }
        ]);
    });
});
