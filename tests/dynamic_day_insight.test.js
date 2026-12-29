const {
    REGIONS,
    getDayInsight,
    setTestState
} = require('../public/app.js');

describe('Dynamic Day Insight Calculation', () => {
    // Reset state before each test
    beforeEach(() => {
        setTestState(2023, REGIONS.ENGLAND_WALES, [], []);
    });

    test('should identify a bridge day between two booked days', () => {
        // Scenario: Mon booked, Wed booked. Check Tue.
        // Mon Jan 9 (Booked), Tue Jan 10 (Target), Wed Jan 11 (Booked)
        // This creates a block of Mon-Wed (3 days).

        const booked = ['2023-01-09', '2023-01-11'];
        setTestState(2023, REGIONS.ENGLAND_WALES, [], booked);

        const target = new Date(2023, 0, 10); // Tue Jan 10
        const insight = getDayInsight(target);

        expect(insight).not.toBeNull();
        expect(insight.bridge).toBe(true);
        // Block: Sat 7, Sun 8, Mon 9, Tue 10, Wed 11 => 5 days off.
        expect(insight.totalDaysOff).toBe(5);
        // Sat-Mon and Wed are already time off, so Tue adds only itself (4 -> 5 days off).
        expect(insight.efficiency).toBe(1);
    });

    test('should calculate efficiency when extending a booked block', () => {
        // Scenario: Mon booked. Check Tue.
        // Mon Jan 9 (Booked), Tue Jan 10 (Target)
        // Block: Sat 7, Sun 8, Mon 9, Tue 10. => 4 days off.
        // Sat-Mon is already a booked break, so Tue adds only itself (3 -> 4 days off).

        const booked = ['2023-01-09'];
        setTestState(2023, REGIONS.ENGLAND_WALES, [], booked);

        const target = new Date(2023, 0, 10); // Tue Jan 10
        const insight = getDayInsight(target);

        expect(insight).not.toBeNull();
        expect(insight.bridge).toBe(false); // Only connected on one side (Mon)
        expect(insight.totalDaysOff).toBe(4);
        expect(insight.efficiency).toBe(1);
    });

    test('should correctly identify bridge with a weekend', () => {
        // Scenario: Fri booked. Check Mon.
        // Fri June 2 (Booked), Sat 3 (Weekend), Sun 4 (Weekend), Mon 5 (Target)
        // Block: Fri 2, Sat 3, Sun 4, Mon 5 => 4 days off.

        const booked = ['2023-06-02']; // Fri June 2
        setTestState(2023, REGIONS.ENGLAND_WALES, [], booked);

        const target = new Date(2023, 5, 5); // Mon June 5
        const insight = getDayInsight(target);

        // Previous day (Sun June 4) is off (weekend).
        // Next day (Tue June 6) is workday.
        // Is it a bridge? Bridge is defined as: prev is off AND next is off.
        // Prev is Sun (off). Next is Tue (on). So bridge is false.

        expect(insight.bridge).toBe(false);

        // However, totalDaysOff should include Fri, Sat, Sun, Mon.
        expect(insight.totalDaysOff).toBe(4);
        // The weekend already belongs to Friday's break, so Mon adds only itself.
        expect(insight.efficiency).toBe(1);
    });

    test('should count a neighbouring weekend only when it is not already part of a booked break', () => {
        // Fri Feb 10 on an empty plan: Fri + Sat + Sun => 3 days off for 1 day of leave.
        const friday = new Date(2023, 1, 10);
        expect(getDayInsight(friday)).toEqual({ efficiency: 3, totalDaysOff: 3, bridge: false });

        // With Mon Feb 13 booked the weekend is already time off (Sat-Mon),
        // so Friday only adds itself even though the break becomes 4 days long.
        setTestState(2023, REGIONS.ENGLAND_WALES, [], ['2023-02-13']);
        expect(getDayInsight(friday)).toEqual({ efficiency: 1, totalDaysOff: 4, bridge: false });
    });

    test('should report the efficiency of the whole break for a booked day', () => {
        // Mon Jan 9 - Fri Jan 13 booked: Sat 7 - Sun 15 => 9 days off for 5 days of leave.
        const booked = ['2023-01-09', '2023-01-10', '2023-01-11', '2023-01-12', '2023-01-13'];
        setTestState(2023, REGIONS.ENGLAND_WALES, [], booked);

        booked.forEach((dateStr) => {
            const [y, m, d] = dateStr.split('-').map(Number);
            const insight = getDayInsight(new Date(y, m - 1, d), dateStr);
            expect(insight.totalDaysOff).toBe(9);
            expect(insight.efficiency).toBeCloseTo(9 / 5);
        });

        // The free Monday after it adds one day: the weekend before it is already time off.
        expect(getDayInsight(new Date(2023, 0, 16))).toEqual({ efficiency: 1, totalDaysOff: 10, bridge: false });
    });

    test('should follow a break across the year boundary', () => {
        // Fri Dec 30 2022 is booked; Mon Jan 2 2023 is the substitute New Year holiday.
        // Tue Jan 3 2023 joins Fri Dec 30 - Mon Jan 2, which is already a booked break.
        setTestState(2023, REGIONS.ENGLAND_WALES, [], ['2022-12-30']);
        expect(getDayInsight(new Date(2023, 0, 3))).toEqual({ efficiency: 1, totalDaysOff: 5, bridge: false });

        // Without that booking, Tue Jan 3 extends Sat Dec 31 - Mon Jan 2 into 4 days off.
        setTestState(2023, REGIONS.ENGLAND_WALES, [], []);
        expect(getDayInsight(new Date(2023, 0, 3))).toEqual({ efficiency: 4, totalDaysOff: 4, bridge: false });
    });

    test('should recalculate when a booked day is removed', () => {
        // Start with Mon booked, Wed booked. Tue is bridge.
        const booked = ['2023-01-09', '2023-01-11'];
        setTestState(2023, REGIONS.ENGLAND_WALES, [], booked);

        let insight = getDayInsight(new Date(2023, 0, 10));
        expect(insight.bridge).toBe(true);

        // Remove Wed booking.
        const newBooked = ['2023-01-09'];
        setTestState(2023, REGIONS.ENGLAND_WALES, [], newBooked);

        insight = getDayInsight(new Date(2023, 0, 10));
        // Now it's just extending Mon. Next day (Wed) is workday.
        expect(insight.bridge).toBe(false);
        expect(insight.totalDaysOff).toBe(4); // Sat-Tue
    });

    test('should handle bridging across custom holidays', () => {
        // Custom holiday on Wed. Book Mon. Check Tue.
        // Mon Jan 9 (Booked), Tue Jan 10 (Target), Wed Jan 11 (Custom Holiday)
        // Thu Jan 12 (Workday).

        const booked = ['2023-01-09'];
        const custom = [{ date: '2023-01-11', name: 'My Holiday' }];
        setTestState(2023, REGIONS.ENGLAND_WALES, custom, booked);

        const target = new Date(2023, 0, 10);
        const insight = getDayInsight(target);

        // Prev: Mon (Booked/Off). Next: Wed (Holiday/Off).
        expect(insight.bridge).toBe(true);

        // Block: Sat 7, Sun 8, Mon 9, Tue 10, Wed 11. => 5 days.
        expect(insight.totalDaysOff).toBe(5);
    });
});
