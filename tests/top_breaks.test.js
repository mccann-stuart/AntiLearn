const {
    REGIONS,
    toLocalISOString,
    setTestState,
    analyzeCurrentPlan,
    selectTopBreaks
} = require('../public/app.js');

const block = (start, totalDays, leaveDays) => ({
    startDate: new Date(`${start}T00:00:00`),
    totalDays,
    leaveDays
});

const starts = (blocks) => blocks.map((b) => toLocalISOString(b.startDate));

describe('selectTopBreaks', () => {
    test('returns an empty list when nothing is booked', () => {
        expect(selectTopBreaks([])).toEqual([]);
    });

    test('returns every break, in date order, when there are three or fewer', () => {
        const blocks = [block('2027-08-28', 9, 5), block('2027-01-01', 4, 1)];
        expect(starts(selectTopBreaks(blocks))).toEqual(['2027-01-01', '2027-08-28']);
    });

    test('picks the three most efficient breaks rather than the three earliest', () => {
        const blocks = [
            block('2027-01-01', 4, 1),   // 4.0x
            block('2027-03-13', 16, 9),  // 1.8x
            block('2027-05-01', 9, 4),   // 2.3x
            block('2027-08-28', 9, 5),   // 1.8x
            block('2027-09-17', 3, 1),   // 3.0x
            block('2027-12-18', 11, 5)   // 2.2x
        ];

        expect(starts(selectTopBreaks(blocks))).toEqual(['2027-01-01', '2027-05-01', '2027-09-17']);
    });

    test('prefers the longer break when two are equally efficient', () => {
        const blocks = [
            block('2027-02-05', 3, 1),
            block('2027-04-02', 6, 2),
            block('2027-06-04', 3, 1),
            block('2027-10-01', 9, 3)
        ];

        // All are 3.0x; the two longest win, then the earlier of the two 3-day breaks.
        expect(starts(selectTopBreaks(blocks))).toEqual(['2027-02-05', '2027-04-02', '2027-10-01']);
    });

    test('honours a different limit', () => {
        const blocks = [block('2027-01-01', 4, 1), block('2027-05-01', 9, 4), block('2027-09-17', 3, 1)];
        expect(starts(selectTopBreaks(blocks, 1))).toEqual(['2027-01-01']);
    });

    test('leaves the list it was given untouched', () => {
        const blocks = [block('2027-08-28', 9, 5), block('2027-01-01', 4, 1), block('2027-09-17', 3, 1)];
        const before = starts(blocks);

        selectTopBreaks(blocks, 2);

        expect(starts(blocks)).toEqual(before);
    });

    test('ranks the breaks of a real plan', () => {
        // 2023, England & Wales:
        //   Fri Jun 2            -> Fri-Sun, 3 days off for 1 day (3.0x)
        //   Mon May 15 - Fri 19  -> Sat 13 - Sun 21, 9 days off for 5 days (1.8x)
        //   Tue Apr 11 - Fri 14  -> Good Friday Apr 7 - Sun 16, 10 days off for 4 days (2.5x)
        //   Wed Feb 8            -> 1 day off for 1 day (1.0x)
        setTestState(2023, REGIONS.ENGLAND_WALES, [], [
            '2023-02-08',
            '2023-04-11', '2023-04-12', '2023-04-13', '2023-04-14',
            '2023-05-15', '2023-05-16', '2023-05-17', '2023-05-18', '2023-05-19',
            '2023-06-02'
        ]);

        const top = selectTopBreaks(analyzeCurrentPlan());

        expect(starts(top)).toEqual(['2023-04-07', '2023-05-13', '2023-06-02']);
    });
});
