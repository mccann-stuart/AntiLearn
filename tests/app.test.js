const {
    REGIONS,
    toLocalISOString,
    getEasterDate,
    getUKHolidays,
    getUSFederalHolidays,
    isWeekend,
    isHoliday,
    getHolidayName,
    calculateContinuousLeave,
    findOptimalPlan,
    addDays,
    setTestState,
    getDayInsight,
    getYearComparison,
    getEfficiencyTier,
    encodePlanString,
    decodePlanString,
    getCurrentState,
    setHolidayDatasetForTests
} = require('../public/app.js');

describe('State Management', () => {
    test('getCurrentState returns correct state structure', () => {
        const state = getCurrentState();
        expect(state).toHaveProperty('currentAllowance');
        expect(state).toHaveProperty('currentYear');
        expect(state).toHaveProperty('currentRegion');
        expect(state).toHaveProperty('currentWeekendPattern');
        expect(state).toHaveProperty('weekendByLocation');
        expect(state).toHaveProperty('bookedDates');
        expect(state).toHaveProperty('customHolidaysByLocation');
        expect(Array.isArray(state.bookedDates)).toBe(true);
        expect(typeof state.customHolidaysByLocation).toBe('object');
    });
});

describe('Date Utilities', () => {
    test('toLocalISOString formats date correctly', () => {
        const date = new Date(2023, 0, 1); // Jan 1 2023
        expect(toLocalISOString(date)).toBe('2023-01-01');
    });

    test('addDays adds days correctly', () => {
        const date = new Date(2023, 0, 1);
        const newDate = addDays(date, 5);
        expect(toLocalISOString(newDate)).toBe('2023-01-06');
    });

    test('isWeekend identifies weekends', () => {
        const saturday = new Date(2023, 0, 7);
        const sunday = new Date(2023, 0, 8);
        const monday = new Date(2023, 0, 9);

        expect(isWeekend(saturday)).toBe(true);
        expect(isWeekend(sunday)).toBe(true);
        expect(isWeekend(monday)).toBe(false);
    });

    test('isWeekend respects weekend pattern', () => {
        setTestState(2023, REGIONS.QATAR, [], [], 'fri-sat');
        const friday = new Date(2023, 0, 6); // Fri
        const saturday = new Date(2023, 0, 7); // Sat
        const sunday = new Date(2023, 0, 8); // Sun

        expect(isWeekend(friday)).toBe(true);
        expect(isWeekend(saturday)).toBe(true);
        expect(isWeekend(sunday)).toBe(false);
    });
});

describe('Holiday Calculations', () => {
    beforeEach(() => {
        setTestState(2023, REGIONS.ENGLAND_WALES, []);
    });

    test('getEasterDate calculates Easter correctly', () => {
        // Easter 2023 is April 9
        const easter2023 = getEasterDate(2023);
        expect(easter2023.getDate()).toBe(9);
        expect(easter2023.getMonth()).toBe(3); // April is month 3 (0-indexed)

        // Easter 2024 is March 31
        const easter2024 = getEasterDate(2024);
        expect(easter2024.getDate()).toBe(31);
        expect(easter2024.getMonth()).toBe(2); // March
    });

    test('getUKHolidays returns correct holidays for England & Wales 2023', () => {
        const holidays = getUKHolidays(2023, REGIONS.ENGLAND_WALES);
        const holidayDates = holidays.map(h => h.date);

        // New Year's Day 2023 was Sunday, substitute is Monday Jan 2
        expect(holidayDates).toContain('2023-01-02');

        // Good Friday 2023: April 7
        expect(holidayDates).toContain('2023-04-07');

        // Easter Monday 2023: April 10
        expect(holidayDates).toContain('2023-04-10');

        // Early May Bank Holiday: May 1
        expect(holidayDates).toContain('2023-05-01');

        // Spring Bank Holiday: May 29
        expect(holidayDates).toContain('2023-05-29');

        // Summer Bank Holiday: Aug 28
        expect(holidayDates).toContain('2023-08-28');

        // Christmas Day: Dec 25 (Monday)
        expect(holidayDates).toContain('2023-12-25');

        // Boxing Day: Dec 26 (Tuesday)
        expect(holidayDates).toContain('2023-12-26');
    });

    test('getUKHolidays handles Scotland holidays correctly', () => {
        const holidays = getUKHolidays(2023, REGIONS.SCOTLAND);
        const holidayDates = holidays.map(h => h.date);

        // Jan 2nd is a holiday in Scotland
        expect(holidayDates).toContain('2023-01-02'); // Jan 1 Sub
        expect(holidayDates).toContain('2023-01-03'); // Jan 2 Sub (since Jan 2 is Mon, which is occupied by Jan 1 sub)

        // St Andrew's Day (Nov 30)
        expect(holidayDates).toContain('2023-11-30');

        // No Easter Monday in Scotland (usually)
        expect(holidayDates).not.toContain('2023-04-10');
    });

    test('getUKHolidays handles Scotland Jan 2nd weekend edge cases', () => {
        // 2021: Jan 1 Fri, Jan 2 Sat.
        // Jan 2 Sat -> Substitute Mon Jan 4.
        const holidays2021 = getUKHolidays(2021, REGIONS.SCOTLAND);
        const dates2021 = holidays2021.map(h => h.date);
        expect(dates2021).toContain('2021-01-01'); // New Year's Day
        expect(dates2021).toContain('2021-01-04'); // 2nd January (Substitute)
        expect(dates2021).not.toContain('2021-01-02'); // Jan 2 Sat
        expect(dates2021).not.toContain('2021-01-03'); // Jan 3 Sun

        // 2022: Jan 1 Sat, Jan 2 Sun.
        // Jan 1 Sat -> Substitute Mon Jan 3.
        // Jan 2 Sun -> Substitute Tue Jan 4.
        const holidays2022 = getUKHolidays(2022, REGIONS.SCOTLAND);
        const dates2022 = holidays2022.map(h => h.date);
        expect(dates2022).toContain('2022-01-03'); // New Year's Day (Substitute)
        expect(dates2022).toContain('2022-01-04'); // 2nd January (Substitute)
        expect(dates2022).not.toContain('2022-01-01'); // Jan 1 Sat
        expect(dates2022).not.toContain('2022-01-02'); // Jan 2 Sun

        // 2023: Jan 1 Sun, Jan 2 Mon.
        // Jan 1 Sun -> Substitute Mon Jan 2.
        // Jan 2 Mon -> Substitute Tue Jan 3.
        const holidays2023 = getUKHolidays(2023, REGIONS.SCOTLAND);
        const dates2023 = holidays2023.map(h => h.date);
        expect(dates2023).toContain('2023-01-02'); // New Year's Day (Substitute)
        expect(dates2023).toContain('2023-01-03'); // 2nd January (Substitute)
    });

    test('getUKHolidays handles Northern Ireland holidays correctly', () => {
        const holidays = getUKHolidays(2023, REGIONS.NORTHERN_IRELAND);
        const holidayDates = holidays.map(h => h.date);

        // St Patrick's Day (Mar 17)
        expect(holidayDates).toContain('2023-03-17');

        // Orangemen's Day (July 12)
        expect(holidayDates).toContain('2023-07-12');
    });

    test('getUKHolidays substitutes St Patrick\'s Day on weekends in NI', () => {
        // 2024: Mar 17 is Sunday -> Substitute is Mon Mar 18
        const holidays2024 = getUKHolidays(2024, REGIONS.NORTHERN_IRELAND);
        const dates2024 = holidays2024.map(h => h.date);
        expect(dates2024).toContain('2024-03-18');
        expect(dates2024).not.toContain('2024-03-17');

        // 2029: Mar 17 is Saturday -> Substitute is Mon Mar 19
        const holidays2029 = getUKHolidays(2029, REGIONS.NORTHERN_IRELAND);
        const dates2029 = holidays2029.map(h => h.date);
        expect(dates2029).toContain('2029-03-19');
        expect(dates2029).not.toContain('2029-03-17');
    });

    test('Substitute holidays logic for Christmas/Boxing Day on weekends', () => {
        // 2021: Xmas (Sat), Boxing (Sun).
        // Xmas Sub -> Mon Dec 27.
        // Boxing Sub -> Tue Dec 28.
        const holidays2021 = getUKHolidays(2021, REGIONS.ENGLAND_WALES);
        const dates2021 = holidays2021.map(h => h.date);

        expect(dates2021).toContain('2021-12-27'); // Xmas Sub
        expect(dates2021).toContain('2021-12-28'); // Boxing Sub

        // 2022: Xmas (Sun), Boxing (Mon).
        // Xmas Sub -> Tue Dec 27.
        // Boxing Day -> Mon Dec 26.
        const holidays2022 = getUKHolidays(2022, REGIONS.ENGLAND_WALES);
        const dates2022 = holidays2022.map(h => h.date);

        expect(dates2022).toContain('2022-12-26'); // Boxing Day
        expect(dates2022).toContain('2022-12-27'); // Xmas Sub
    });

    test('isHoliday uses current state correctly', () => {
        setTestState(2023, REGIONS.ENGLAND_WALES, []);
        expect(isHoliday(new Date(2023, 11, 25))).toBe(true); // Xmas
        expect(isHoliday(new Date(2023, 11, 24))).toBe(false); // Xmas Eve
    });

    test('Leap year handling (Feb 29)', () => {
        // 2024 is a leap year. Feb 29 exists.
        const leapDay = new Date(2024, 1, 29);
        expect(leapDay.getDate()).toBe(29);
        expect(leapDay.getMonth()).toBe(1); // Feb

        // 2023 is not a leap year. Feb 29 becomes Mar 1.
        const notLeapDay = new Date(2023, 1, 29);
        expect(notLeapDay.getMonth()).toBe(2); // Mar
        expect(notLeapDay.getDate()).toBe(1);
    });

    test('getUKHolidays handles leap year correctly (2024)', () => {
        // 2024 is a leap year. Easter Sunday is March 31.
        // Good Friday should be March 29.
        const holidays = getUKHolidays(2024, REGIONS.ENGLAND_WALES);
        const holidayDates = holidays.map(h => h.date);

        expect(holidayDates).toContain('2024-03-29'); // Good Friday
        expect(holidayDates).toContain('2024-04-01'); // Easter Monday
    });

    test('Dataset holidays are used for Canada and U.S. states', () => {
        const dataset = {
            updatedAt: '2026-02-17',
            locations: {
                CA: {
                    name: 'Canada',
                    years: {
                        '2026': [
                            { date: '2026-07-01', name: 'Canada Day', type: 'national', source: 'calendarific' }
                        ]
                    }
                },
                'US-CA': {
                    name: 'California',
                    years: {
                        '2026': [
                            { date: '2026-01-01', name: 'New Year Override', type: 'local', source: 'calendarific' },
                            { date: '2026-03-31', name: 'Cesar Chavez Day', type: 'local', source: 'calendarific' }
                        ]
                    }
                }
            }
        };

        setHolidayDatasetForTests(dataset);

        setTestState(2026, REGIONS.CANADA, []);
        expect(getHolidayName(new Date(2026, 6, 1))).toBe('Canada Day');

        setTestState(2026, REGIONS.US_CA, []);
        expect(getHolidayName(new Date(2026, 0, 1))).toBe('New Year Override');
        expect(getHolidayName(new Date(2026, 2, 31))).toBe('Cesar Chavez Day');

        setHolidayDatasetForTests(null);
    });

    test('U.S. federal holidays remain available when a state dataset year is empty', () => {
        setHolidayDatasetForTests({
            updatedAt: '2026-07-19',
            locations: {
                'US-MO': {
                    name: 'Missouri',
                    years: { '2027': [] }
                }
            }
        });
        setTestState(2027, REGIONS.US_MO, []);

        expect(getUSFederalHolidays(2027)).toHaveLength(12);
        expect(getHolidayName(new Date(2027, 6, 5))).toBe('Independence Day');
        expect(getHolidayName(new Date(2027, 11, 24))).toBe('Christmas Day');

        setHolidayDatasetForTests(null);
    });

    test('U.S. provider and state holidays override the calculated federal fallback by date', () => {
        setHolidayDatasetForTests({
            updatedAt: '2027-test',
            locations: {
                'US-MO': {
                    name: 'Missouri',
                    years: {
                        '2027': [
                            { date: '2027-07-05', name: 'Provider Independence Day' },
                            { date: '2027-05-08', name: 'Truman Day' }
                        ]
                    }
                }
            }
        });
        setTestState(2027, REGIONS.US_MO, []);

        expect(getHolidayName(new Date(2027, 6, 5))).toBe('Provider Independence Day');
        expect(getHolidayName(new Date(2027, 4, 8))).toBe('Truman Day');
        expect(getHolidayName(new Date(2027, 11, 24))).toBe('Christmas Day');

        setHolidayDatasetForTests(null);
    });

    test('Legacy country-keyed datasets still work for existing locations', () => {
        const dataset = {
            updatedAt: '2026-02-17',
            countries: {
                QA: {
                    name: 'Qatar',
                    years: {
                        '2026': [
                            { date: '2026-01-01', name: 'New Year', type: 'national', source: 'calendarific' }
                        ]
                    }
                }
            }
        };

        setHolidayDatasetForTests(dataset);

        setTestState(2026, REGIONS.QATAR, []);
        expect(getHolidayName(new Date(2026, 0, 1))).toBe('New Year');

        setHolidayDatasetForTests(null);
    });

    test('Ignores Canadian and American non-holiday public dates in cached or legacy datasets during planning', () => {
        const dataset = {
            updatedAt: '2026-04-01',
            locations: {
                CA: {
                    name: 'Canada',
                    years: {
                        '2026': [
                            { date: '2026-02-02', name: 'Groundhog Day', type: 'Observance', source: 'calendarific' },
                            { date: '2026-02-16', name: 'Family Day', type: 'Common local holiday', source: 'calendarific' },
                            { date: '2026-02-18', name: 'Ash Wednesday', type: 'Christian', source: 'calendarific' },
                            { date: '2026-03-20', name: 'Eid ul Fitr (Provisional)', type: 'Muslim', source: 'calendarific' },
                            { date: '2026-04-03', name: 'Good Friday', type: 'National holiday', source: 'calendarific' },
                            { date: '2026-04-06', name: 'Easter Monday (Public Service)', type: 'National holiday', source: 'calendarific' },
                            { date: '2026-07-01', name: 'Canada Day', type: 'National holiday', source: 'calendarific' }
                        ]
                    }
                },
                'US-CA': {
                    name: 'California',
                    years: {
                        '2026': [
                            { date: '2026-02-04', name: 'Rosa Parks Day', type: 'Local observance', source: 'calendarific' },
                            { date: '2026-02-18', name: 'Ash Wednesday', type: 'Christian', source: 'calendarific' },
                            { date: '2026-03-31', name: 'Cesar Chavez Day', type: 'Local holiday', source: 'calendarific' },
                            { date: '2026-04-03', name: 'Good Friday (half day)', type: 'Local holiday', source: 'calendarific' },
                            { date: '2026-05-22', name: 'Harvey Milk Day', type: 'Local observance', source: 'calendarific' },
                            { date: '2026-09-21', name: 'Yom Kippur', type: 'Hebrew', source: 'calendarific' }
                        ]
                    }
                },
                QA: {
                    name: 'Qatar',
                    years: {
                        '2026': [
                            { date: '2026-03-20', name: 'Eid al-Fitr', type: 'Muslim', source: 'calendarific' }
                        ]
                    }
                }
            }
        };

        setHolidayDatasetForTests(dataset);

        setTestState(2026, REGIONS.CANADA, []);
        expect(isHoliday(new Date(2026, 3, 3))).toBe(true);   // Good Friday
        expect(isHoliday(new Date(2026, 6, 1))).toBe(true);   // Canada Day
        expect(isHoliday(new Date(2026, 1, 2))).toBe(false);  // Groundhog Day
        expect(isHoliday(new Date(2026, 1, 16))).toBe(false); // Provincial Family Day
        expect(isHoliday(new Date(2026, 1, 18))).toBe(false); // Ash Wednesday
        expect(isHoliday(new Date(2026, 2, 20))).toBe(false); // Eid observance
        expect(isHoliday(new Date(2026, 3, 6))).toBe(false);  // Public Service Easter Monday

        // Booking Thu Feb 19 in Canada should NOT merge with Ash Wednesday (Feb 18) as a free holiday
        const canadaBlock = calculateContinuousLeave(new Date(2026, 1, 19), 1);
        expect(toLocalISOString(canadaBlock.startDate)).toBe('2026-02-19');
        expect(canadaBlock.totalDaysOff).toBe(1);

        setTestState(2026, REGIONS.US_CA, []);
        expect(isHoliday(new Date(2026, 2, 31))).toBe(true);  // Cesar Chavez Day (State holiday)
        expect(isHoliday(new Date(2026, 6, 3))).toBe(true);   // Observed Independence Day (federal fallback)
        expect(isHoliday(new Date(2026, 1, 4))).toBe(false);  // Rosa Parks Day (Local observance)
        expect(isHoliday(new Date(2026, 1, 18))).toBe(false); // Ash Wednesday
        expect(isHoliday(new Date(2026, 3, 3))).toBe(false);  // Good Friday (half day)
        expect(isHoliday(new Date(2026, 4, 22))).toBe(false); // Harvey Milk Day (Local observance)
        expect(isHoliday(new Date(2026, 8, 21))).toBe(false); // Yom Kippur

        // Booking Thu May 21 in California should NOT treat Harvey Milk Day (Fri May 22) as a public holiday
        const caBlock = calculateContinuousLeave(new Date(2026, 4, 21), 1);
        expect(toLocalISOString(caBlock.startDate)).toBe('2026-05-21');
        expect(toLocalISOString(caBlock.endDate)).toBe('2026-05-21');
        expect(caBlock.totalDaysOff).toBe(1);

        // Gulf religious holidays remain intact
        setTestState(2026, REGIONS.QATAR, []);
        expect(isHoliday(new Date(2026, 2, 20))).toBe(true);

        setHolidayDatasetForTests(null);
    });
});

describe('Optimization Logic', () => {
    beforeEach(() => {
        setTestState(2023, REGIONS.ENGLAND_WALES, []);
    });

    afterEach(() => {
        setHolidayDatasetForTests(null);
    });

    test('calculateContinuousLeave correctly calculates efficiency', () => {
        // Easter 2023: Fri Apr 7, Mon Apr 10.
        // Taking Apr 3, 4, 5, 6 (4 days) -> Off from Sat Apr 1 to Mon Apr 10.
        // Total off: Sat 1, Sun 2, Mon 3, Tue 4, Wed 5, Thu 6, Fri 7 (Hol), Sat 8, Sun 9, Mon 10 (Hol).
        // That is 10 days off for 4 days leave.

        const start = new Date(2023, 3, 3); // Apr 3 (Monday)
        const leaveDaysToUse = 4;

        const result = calculateContinuousLeave(start, leaveDaysToUse);

        expect(result.leaveDaysUsed).toBe(4);
        // Start date of break: Sat Apr 1 (weekend before)
        expect(toLocalISOString(result.startDate)).toBe('2023-04-01');
        // End date of break: Mon Apr 10 (holiday)
        expect(toLocalISOString(result.endDate)).toBe('2023-04-10');

        // Days off: 1,2,3,4,5,6,7,8,9,10 = 10 days
        expect(result.totalDaysOff).toBe(10);
        expect(result.efficiency).toBe(2.5); // 10 / 4
    });

    test('calculateContinuousLeave bridges weekends', () => {
        // Fri -> Mon. Leave on Fri (1 day). Off Fri, Sat, Sun.
        const start = new Date(2023, 5, 2); // June 2 (Friday)
        const result = calculateContinuousLeave(start, 1);

        expect(result.leaveDaysUsed).toBe(1);
        expect(toLocalISOString(result.startDate)).toBe('2023-06-02'); // Fri (Workday/Leave)
        expect(toLocalISOString(result.endDate)).toBe('2023-06-04'); // Sun (Weekend)
        expect(result.totalDaysOff).toBe(3);
    });

    test('calculateContinuousLeave handles year boundary (Dec -> Jan)', () => {
        const start = new Date(2023, 11, 28); // Dec 28 (Thu)
        const leaveDaysToUse = 3; // Thu, Fri, Tue (Jan 2) - Mon Jan 1 is holiday

        const result = calculateContinuousLeave(start, leaveDaysToUse);

        expect(result.leaveDaysUsed).toBe(3);
        expect(toLocalISOString(result.startDate)).toBe('2023-12-28');
        expect(toLocalISOString(result.endDate)).toBe('2024-01-02');
        expect(result.totalDaysOff).toBe(6);
    });

    test('findOptimalPlan returns valid plan', () => {
        // 2023, 25 days allowance
        const plan = findOptimalPlan(2023, 25);

        expect(plan.length).toBeGreaterThan(0);
        expect(plan.length).toBeLessThanOrEqual(6);

        let totalLeaveUsed = 0;
        plan.forEach(block => {
            totalLeaveUsed += block.leaveDaysUsed;

            // Check overlaps
            plan.forEach(otherBlock => {
                if (block === otherBlock) return;
                // Simple overlap check
                const overlap = (block.startDate <= otherBlock.endDate && block.endDate >= otherBlock.startDate);
                expect(overlap).toBe(false);
            });
        });

        expect(totalLeaveUsed).toBe(25);

        // Ensure efficiency is good (at least > 2 for optimal planning around holidays)
        // Easter usually gives > 2
        const bestBlock = plan.sort((a, b) => b.efficiency - a.efficiency)[0];
        expect(bestBlock.efficiency).toBeGreaterThan(1.5);
    });

    test.each([
        [REGIONS.ENGLAND_WALES],
        [REGIONS.SCOTLAND],
        [REGIONS.NORTHERN_IRELAND]
    ])('findOptimalPlan uses the full annual allowance for %s without one year-end cluster', (region) => {
        const year = 2025;
        setTestState(year, region, [], [], 'sat-sun', 25);

        const plan = findOptimalPlan(year, 25);
        const totalLeaveUsed = plan.reduce((sum, block) => sum + block.leaveDaysUsed, 0);
        const largestBlock = Math.max(...plan.map(block => block.leaveDaysUsed));
        const decemberLeave = plan
            .filter(block => block.startDate.getMonth() === 11 || block.endDate.getMonth() === 11)
            .reduce((sum, block) => sum + block.leaveDaysUsed, 0);

        expect(totalLeaveUsed).toBe(25);
        expect(plan.length).toBeLessThanOrEqual(6);
        expect(largestBlock).toBeLessThanOrEqual(10);
        expect(decemberLeave).toBeLessThan(25);
        plan.forEach(block => {
            expect(block.startDate.getFullYear()).toBe(year);
            expect(block.endDate.getFullYear()).toBe(year);
        });
    });

    test.each([
        [REGIONS.QATAR],
        [REGIONS.SAUDI_ARABIA],
        [REGIONS.UAE],
        [REGIONS.CANADA],
        [REGIONS.US_CA]
    ])('findOptimalPlan uses full default allowance for dataset-backed location %s', (region) => {
        const year = 2026;
        const dataset = {
            updatedAt: '2026-test',
            locations: {
                QA: {
                    years: {
                        '2026': [
                            { date: '2026-01-01', name: 'New Year' },
                            { date: '2026-03-31', name: 'Eid' }
                        ]
                    }
                },
                SA: {
                    years: {
                        '2026': [
                            { date: '2026-02-22', name: 'Founding Day' },
                            { date: '2026-09-23', name: 'National Day' }
                        ]
                    }
                },
                AE: {
                    years: {
                        '2026': [
                            { date: '2026-01-01', name: 'New Year' },
                            { date: '2026-12-02', name: 'National Day' }
                        ]
                    }
                },
                CA: {
                    years: {
                        '2026': [
                            { date: '2026-07-01', name: 'Canada Day' },
                            { date: '2026-12-25', name: 'Christmas' }
                        ]
                    }
                },
                'US-CA': {
                    years: {
                        '2026': [
                            { date: '2026-01-01', name: 'New Year' },
                            { date: '2026-07-04', name: 'Independence Day' }
                        ]
                    }
                }
            }
        };
        setHolidayDatasetForTests(dataset);
        setTestState(year, region, [], [], undefined, 25);

        const plan = findOptimalPlan(year, 25);
        const totalLeaveUsed = plan.reduce((sum, block) => sum + block.leaveDaysUsed, 0);

        expect(totalLeaveUsed).toBe(25);
        expect(plan.length).toBeLessThanOrEqual(6);
        expect(Math.max(...plan.map(block => block.leaveDaysUsed))).toBeLessThanOrEqual(10);
        plan.forEach(block => {
            expect(block.startDate.getFullYear()).toBe(year);
            expect(block.endDate.getFullYear()).toBe(year);
        });

    });

    test('findOptimalPlan works with small allowances', () => {
        const planOneDay = findOptimalPlan(2023, 1);
        expect(planOneDay.length).toBeGreaterThan(0);
        expect(planOneDay[0].leaveDaysUsed).toBeLessThanOrEqual(1);

        const planTwoDays = findOptimalPlan(2023, 2);
        expect(planTwoDays.length).toBeGreaterThan(0);
        const totalLeaveUsed = planTwoDays.reduce((sum, block) => sum + block.leaveDaysUsed, 0);
        expect(totalLeaveUsed).toBeLessThanOrEqual(2);
    });

    test('findOptimalPlan returns empty plan with zero allowance', () => {
        const plan = findOptimalPlan(2023, 0);
        expect(Array.isArray(plan)).toBe(true);
        expect(plan.length).toBe(0);
    });
});

describe('Smart Insights', () => {
    beforeEach(() => {
        setTestState(2023, REGIONS.ENGLAND_WALES, []);
    });

    test('getEfficiencyTier buckets correctly', () => {
        expect(getEfficiencyTier(3.5)).toBe('high');
        expect(getEfficiencyTier(2.1)).toBe('mid');
        expect(getEfficiencyTier(1.4)).toBe('low');
    });

    test('getDayInsight detects bridge day with custom holiday', () => {
        setTestState(2023, REGIONS.ENGLAND_WALES, [{ date: '2023-07-06', name: 'Custom Break' }]); // Thursday
        const insight = getDayInsight(new Date(2023, 6, 7)); // Friday between holiday and weekend
        expect(insight).not.toBeNull();
        expect(insight.bridge).toBe(true);
        expect(insight.efficiency).toBeGreaterThan(1);
    });

    test('heatmap insight updates when a neighboring day is booked', () => {
        setTestState(2023, REGIONS.ENGLAND_WALES, [], []);
        const target = new Date(2023, 1, 10); // Fri Feb 10 2023
        const baseInsight = getDayInsight(target);
        // Fri + Sat + Sun
        expect(baseInsight).toEqual({ efficiency: 3, totalDaysOff: 3, bridge: false });

        setTestState(2023, REGIONS.ENGLAND_WALES, [], ['2023-02-09']); // Thu Feb 9 2023
        const updatedInsight = getDayInsight(target);
        // The break grows to Thu-Sun and Friday now sits between two days off, but it
        // still adds the same three days: Thursday was already time off, so it does not
        // make Friday more valuable.
        expect(updatedInsight).toEqual({ efficiency: 3, totalDaysOff: 4, bridge: true });
    });

    test('getYearComparison provides comparative data', () => {
        const comparison = getYearComparison(2023, 5);
        expect(comparison.currentYear).toBe(2023);
        expect(comparison.previousYear).toBe(2022);
        expect(comparison.currentBest).toBeGreaterThan(0);
        expect(comparison.previousBest).toBeGreaterThan(0);
    });

    test('Optimization considers custom holidays', () => {
        // Add a custom holiday on a Wednesday.
        // If we take Thu/Fri off, we get Wed-Sun off (5 days).
        setTestState(2023, REGIONS.ENGLAND_WALES, [{ date: '2023-06-07', name: 'My Birthday' }]); // Wed June 7

        // Check if June 7 is treated as a holiday
        expect(isHoliday(new Date(2023, 5, 7))).toBe(true);

        const result = calculateContinuousLeave(new Date(2023, 5, 8), 2); // Start Thu June 8, use 2 days (Thu, Fri)

        expect(result.leaveDaysUsed).toBe(2);
        expect(toLocalISOString(result.startDate)).toBe('2023-06-07'); // Starts on the holiday
        expect(toLocalISOString(result.endDate)).toBe('2023-06-11'); // Ends on Sunday
        expect(result.totalDaysOff).toBe(5);
    });
});

describe('Shareable Links', () => {
    test('encodePlanString and decodePlanString round-trip correctly', () => {
        const payload = {
            currentAllowance: 15,
            currentYear: 2025,
            currentRegion: REGIONS.SCOTLAND,
            currentWeekendPattern: 'sat-sun',
            bookedDates: ['2025-06-01', '2025-06-02'],
            customHolidays: [{ date: '2025-06-05', name: 'Test Holiday' }]
        };

        const encoded = encodePlanString(payload);
        expect(typeof encoded).toBe('string');

        const decoded = decodePlanString(encoded);
        expect(decoded).not.toBeNull();
        expect(decoded.currentAllowance).toBe(payload.currentAllowance);
        expect(decoded.currentYear).toBe(payload.currentYear);
        expect(decoded.currentRegion).toBe(payload.currentRegion);
        expect(decoded.currentWeekendPattern).toBe(payload.currentWeekendPattern);
        expect(decoded.bookedDates).toEqual(payload.bookedDates);
        expect(decoded.customHolidays).toEqual(payload.customHolidays);
    });

    test('decodePlanString returns null on invalid input', () => {
        expect(decodePlanString('!not_base64')).toBeNull();
        expect(decodePlanString(null)).toBeNull();
    });

    test('decodePlanString returns null on invalid JSON syntax', () => {
        // "{"invalid": "json" - missing closing brace
        const invalidJsonBase64 = 'eyJpbnZhbGlkIjogImpzb24=';
        expect(decodePlanString(invalidJsonBase64)).toBeNull();
    });
});
