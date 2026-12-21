import holidayShared from '../public/holiday_shared.js';

const {
    DATE_REGEX,
    isPlanningPublicHoliday,
    isValidISODateString,
    selectCalendarificType
} = holidayShared;

function matchesExpectedYear(date, year) {
    if (!Number.isInteger(year)) return true;
    return date.startsWith(`${year}-`);
}

function normalizeCalendarific(holidays, options = {}) {
    if (!Array.isArray(holidays)) return [];
    return holidays
        .map((holiday) => {
            if (!holiday || typeof holiday !== 'object') return null;
            const dateIso = holiday.date ? holiday.date.iso : null;
            const date = typeof dateIso === 'string' ? dateIso.slice(0, 10) : null;
            if (!isValidISODateString(date) || !matchesExpectedYear(date, options.year)) {
                return null;
            }
            const name = typeof holiday.name === 'string' ? holiday.name : 'Holiday';
            if (options.countryCode && !isPlanningPublicHoliday({ ...holiday, name }, options)) {
                return null;
            }
            const type = selectCalendarificType(holiday);
            return { date, name, type, source: 'calendarific' };
        })
        .filter(Boolean);
}

function normalizeTallyfy(holidays, options = {}) {
    if (!Array.isArray(holidays)) return [];
    return holidays
        .map((holiday) => {
            if (!holiday || typeof holiday !== 'object') return null;
            const observedDate = holiday.is_observed_shifted && typeof holiday.observed_date === 'string'
                ? holiday.observed_date.slice(0, 10)
                : null;
            const rawDate = typeof holiday.date === 'string' ? holiday.date.slice(0, 10) : null;
            const date = isValidISODateString(observedDate) ? observedDate : rawDate;
            if (!isValidISODateString(date) || !matchesExpectedYear(date, options.year)) {
                return null;
            }
            const name = typeof holiday.name === 'string' ? holiday.name : 'Holiday';
            const type = typeof holiday.type === 'string' ? holiday.type : 'national';
            if (options.countryCode && !isPlanningPublicHoliday({ ...holiday, name, type }, options)) {
                return null;
            }
            return { date, name, type, source: 'tallyfy' };
        })
        .filter(Boolean);
}

function mergeHolidayLists(calendarificList, tallyfyList) {
    const byDate = new Map();

    for (let i = 0; i < tallyfyList.length; i++) {
        const item = tallyfyList[i];
        if (!byDate.has(item.date)) {
            byDate.set(item.date, item);
        }
    }

    for (let i = 0; i < calendarificList.length; i++) {
        const item = calendarificList[i];
        const existing = byDate.get(item.date);
        if (existing !== undefined) {
            byDate.set(item.date, {
                date: item.date,
                name: item.name,
                type: item.type,
                source: item.source,
                sourceAlt: existing.source
            });
        } else {
            byDate.set(item.date, item);
        }
    }

    const result = new Array(byDate.size);
    let idx = 0;
    for (const value of byDate.values()) {
        result[idx++] = value;
    }

    result.sort((a, b) => {
        return a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
    });

    return result;
}

export {
    DATE_REGEX,
    isPlanningPublicHoliday,
    isValidISODateString,
    normalizeCalendarific,
    normalizeTallyfy,
    mergeHolidayLists
};
