/**
 * @jest-environment jsdom
 */

const STORAGE_KEY = 'vacationMaximiser';
const REPLAN_DELAY_MS = 60; // resetToOptimal computes the plan 50 ms after it is called

describe('Plan persistence', () => {
    let app;
    let store;

    const savedState = () => (store[STORAGE_KEY] ? JSON.parse(store[STORAGE_KEY]) : null);
    const yearsOf = (dates) => Array.from(new Set(dates.map((d) => d.slice(0, 4))));

    /** Loads the app as a browser would on `today`, with `saved` already in localStorage. */
    function openApp(today, saved = null) {
        jest.resetModules();
        jest.setSystemTime(today);
        document.body.innerHTML = `
            <div id="sticky-header"></div>
            <select id="year-select"></select>
            <select id="location-select">
                <option value="england-wales" selected>England & Wales</option>
            </select>
            <select id="weekend-select"></select>
            <input id="allowance-input" value="25">
            <button id="reset-btn">Reset</button>
            <button id="export-btn">Export</button>
            <button id="share-btn">Share</button>
            <h2 id="calendar-year-title"></h2>
            <div id="days-used"></div>
            <div id="days-off"></div>
            <div id="stats-announcer"></div>
            <div id="recommendations"></div>
            <div id="calendar" data-render-key=""></div>
            <div id="yoy-main"></div>
            <div id="yoy-sub"></div>
            <div id="holiday-data-status"></div>
            <form id="custom-holiday-form" class="custom-holiday-inputs">
                <input type="date" id="custom-date-input" required>
                <input type="text" id="custom-name-input" required>
                <button type="submit" id="add-custom-btn">Add</button>
            </form>
            <div id="custom-holidays-list"></div>
            <div id="toast-container"></div>
        `;
        store = saved ? { [STORAGE_KEY]: JSON.stringify(saved) } : {};
        app = require('../public/app.js');
    }

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation((key) => (key in store ? store[key] : null));
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => { store[key] = String(value); });
        jest.spyOn(console, 'warn').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    test('changing the year saves the plan that was computed for the new year', () => {
        openApp(new Date(2026, 5, 15));
        jest.advanceTimersByTime(REPLAN_DELAY_MS);
        expect(yearsOf(app.getCurrentState().bookedDates)).toEqual(['2026']);

        const yearSelect = document.getElementById('year-select');
        yearSelect.value = '2027';
        yearSelect.dispatchEvent(new Event('change'));
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        const inMemory = app.getCurrentState();
        expect(inMemory.currentYear).toBe(2027);
        expect(inMemory.bookedDates.length).toBeGreaterThan(0);
        expect(yearsOf(inMemory.bookedDates)).toEqual(['2027']);

        // What a reload would restore must be the 2027 plan, not last year's bookings.
        expect(savedState().currentYear).toBe(2027);
        expect(savedState().bookedDates).toEqual(inMemory.bookedDates);
    });

    test('Reset Plan saves the recomputed plan, not the edited one it replaced', () => {
        openApp(new Date(2026, 5, 15));
        jest.advanceTimersByTime(REPLAN_DELAY_MS);
        const optimal = app.getCurrentState().bookedDates;

        // A manual edit: one extra day on top of the optimal plan (Wed Jun 17 2026).
        expect(optimal).not.toContain('2026-06-17');
        app.toggleDateBooking('2026-06-17');
        expect(savedState().bookedDates).toContain('2026-06-17');

        document.getElementById('reset-btn').click();
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        expect(app.getCurrentState().bookedDates).toEqual(optimal);
        expect(savedState().bookedDates).toEqual(optimal);
    });

    test('changing the allowance saves the plan computed for the new allowance', () => {
        openApp(new Date(2026, 5, 15));
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        const allowanceInput = document.getElementById('allowance-input');
        allowanceInput.value = '10';
        allowanceInput.dispatchEvent(new Event('change'));
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        const inMemory = app.getCurrentState();
        expect(inMemory.currentAllowance).toBe(10);
        expect(inMemory.bookedDates.length).toBeGreaterThan(0);
        expect(inMemory.bookedDates.length).toBeLessThanOrEqual(10);
        expect(savedState().currentAllowance).toBe(10);
        expect(savedState().bookedDates).toEqual(inMemory.bookedDates);
    });

    test('a plan saved for a past year is replaced by a plan for this year', () => {
        const lastYearsPlan = {
            currentAllowance: 5,
            currentYear: 2025,
            currentRegion: 'england-wales',
            bookedDates: ['2025-05-27', '2025-05-28', '2025-05-29', '2025-05-30', '2025-08-22']
        };

        openApp(new Date(2026, 0, 5), lastYearsPlan);
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        const inMemory = app.getCurrentState();
        expect(inMemory.currentYear).toBe(2026);
        expect(inMemory.currentAllowance).toBe(5);
        expect(inMemory.bookedDates.length).toBeGreaterThan(0);
        expect(inMemory.bookedDates.length).toBeLessThanOrEqual(5);
        expect(yearsOf(inMemory.bookedDates)).toEqual(['2026']);

        // Every booking is on the calendar being shown, so the stats can be trusted.
        expect(document.getElementById('days-used').textContent).toBe(String(inMemory.bookedDates.length));
        expect(savedState().currentYear).toBe(2026);
        expect(savedState().bookedDates).toEqual(inMemory.bookedDates);
    });

    test('bookings left over from another year are dropped from a restored plan', () => {
        const mixedPlan = {
            currentAllowance: 25,
            currentYear: 2026,
            currentRegion: 'england-wales',
            bookedDates: ['2025-12-29', '2026-05-26', '2026-05-27', '2027-01-04']
        };

        openApp(new Date(2026, 5, 15), mixedPlan);

        expect(app.getCurrentState().bookedDates).toEqual(['2026-05-26', '2026-05-27']);
        expect(savedState().bookedDates).toEqual(['2026-05-26', '2026-05-27']);
        expect(document.getElementById('days-used').textContent).toBe('2');
    });

    test('a saved plan for the year on screen is restored as it was', () => {
        const plan = {
            currentAllowance: 25,
            currentYear: 2026,
            currentRegion: 'england-wales',
            bookedDates: ['2026-05-26', '2026-05-27', '2026-08-28']
        };

        openApp(new Date(2026, 5, 15), plan);
        jest.advanceTimersByTime(REPLAN_DELAY_MS);

        expect(app.getCurrentState().bookedDates).toEqual(plan.bookedDates);
        expect(Storage.prototype.setItem).not.toHaveBeenCalled();
    });
});
