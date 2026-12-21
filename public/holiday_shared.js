(function (root) {
    'use strict';

    const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
    const US_FEDERAL_HOLIDAY_SOURCE = 'calculated';
    const NORTH_AMERICA_COUNTRY_CODES = new Set(['CA', 'US']);

    const CALENDARIFIC_GULF_NATIONAL_TYPES = 'national,religious';
    const CALENDARIFIC_NATIONAL_TYPES = 'national';
    const CALENDARIFIC_LOCAL_TYPES = 'local';

    const NON_HOLIDAY_NAME_REGEX = /\b(half[\s-]?day|(?:federal\s+)?public\s+service)\b/i;
    const NON_HOLIDAY_TYPE_REGEX = /\b(observance|optional|restricted|half[\s-]?day|de[\s-]?facto|silent\s+day|flag\s+day|season|clock\s+change|daylight\s+saving|sporting|working\s+day|school|awareness|commemorat\w*|unofficial|public\s+service)\b/i;
    const RELIGIOUS_TYPE_REGEX = /\b(religious|christian|orthodox|muslim|islamic|hebrew|jewish|hindu|hinduism|buddhist|sikh|bahai)\b/i;
    const NATIONAL_PUBLIC_HOLIDAY_TYPE_REGEX = /^(national|national holiday|federal|federal holiday|statutory|statutory holiday|public|public holiday|bank holiday)$/i;
    const LOCAL_PUBLIC_HOLIDAY_TYPE_REGEX = /^(national|national holiday|federal|federal holiday|statutory|statutory holiday|public|public holiday|bank holiday|local|local holiday|common local holiday|state|state holiday|state legal holiday|state public holiday)$/i;

    const GULF_DATASET_LOCATIONS = Object.freeze([
        {
            datasetKey: 'QA',
            countryCode: 'QA',
            label: 'Qatar',
            defaultWeekend: 'fri-sat',
            group: 'Persian Gulf'
        },
        {
            datasetKey: 'AE',
            countryCode: 'AE',
            label: 'United Arab Emirates',
            defaultWeekend: 'sat-sun',
            group: 'Persian Gulf'
        },
        {
            datasetKey: 'SA',
            countryCode: 'SA',
            label: 'Saudi Arabia',
            defaultWeekend: 'fri-sat',
            group: 'Persian Gulf'
        }
    ]);

    const US_STATE_DEFINITIONS = Object.freeze([
        { code: 'AL', label: 'Alabama' },
        { code: 'AK', label: 'Alaska' },
        { code: 'AZ', label: 'Arizona' },
        { code: 'AR', label: 'Arkansas' },
        { code: 'CA', label: 'California' },
        { code: 'CO', label: 'Colorado' },
        { code: 'CT', label: 'Connecticut' },
        { code: 'DE', label: 'Delaware' },
        { code: 'FL', label: 'Florida' },
        { code: 'GA', label: 'Georgia' },
        { code: 'HI', label: 'Hawaii' },
        { code: 'ID', label: 'Idaho' },
        { code: 'IL', label: 'Illinois' },
        { code: 'IN', label: 'Indiana' },
        { code: 'IA', label: 'Iowa' },
        { code: 'KS', label: 'Kansas' },
        { code: 'KY', label: 'Kentucky' },
        { code: 'LA', label: 'Louisiana' },
        { code: 'ME', label: 'Maine' },
        { code: 'MD', label: 'Maryland' },
        { code: 'MA', label: 'Massachusetts' },
        { code: 'MI', label: 'Michigan' },
        { code: 'MN', label: 'Minnesota' },
        { code: 'MS', label: 'Mississippi' },
        { code: 'MO', label: 'Missouri' },
        { code: 'MT', label: 'Montana' },
        { code: 'NE', label: 'Nebraska' },
        { code: 'NV', label: 'Nevada' },
        { code: 'NH', label: 'New Hampshire' },
        { code: 'NJ', label: 'New Jersey' },
        { code: 'NM', label: 'New Mexico' },
        { code: 'NY', label: 'New York' },
        { code: 'NC', label: 'North Carolina' },
        { code: 'ND', label: 'North Dakota' },
        { code: 'OH', label: 'Ohio' },
        { code: 'OK', label: 'Oklahoma' },
        { code: 'OR', label: 'Oregon' },
        { code: 'PA', label: 'Pennsylvania' },
        { code: 'RI', label: 'Rhode Island' },
        { code: 'SC', label: 'South Carolina' },
        { code: 'SD', label: 'South Dakota' },
        { code: 'TN', label: 'Tennessee' },
        { code: 'TX', label: 'Texas' },
        { code: 'UT', label: 'Utah' },
        { code: 'VT', label: 'Vermont' },
        { code: 'VA', label: 'Virginia' },
        { code: 'WA', label: 'Washington' },
        { code: 'WV', label: 'West Virginia' },
        { code: 'WI', label: 'Wisconsin' },
        { code: 'WY', label: 'Wyoming' }
    ]);

    const COUNTRY_LEVEL_DATASET_LOCATIONS = Object.freeze([
        ...GULF_DATASET_LOCATIONS,
        {
            datasetKey: 'CA',
            countryCode: 'CA',
            label: 'Canada',
            defaultWeekend: 'sat-sun',
            group: 'North America'
        }
    ]);

    const US_NATIONAL_BASELINE = Object.freeze({
        datasetKey: 'US',
        countryCode: 'US',
        label: 'United States',
        defaultWeekend: 'sat-sun',
        group: 'North America'
    });

    const US_STATE_DATASET_LOCATIONS = Object.freeze(
        US_STATE_DEFINITIONS.map((state) => ({
            datasetKey: `US-${state.code}`,
            countryCode: 'US',
            label: state.label,
            defaultWeekend: 'sat-sun',
            group: 'North America',
            calendarificLocation: `us-${state.code.toLowerCase()}`
        }))
    );

    const DATASET_LOCATIONS = Object.freeze([
        ...COUNTRY_LEVEL_DATASET_LOCATIONS,
        ...US_STATE_DATASET_LOCATIONS
    ]);

    const DATASET_LOCATION_BY_KEY = Object.freeze(
        DATASET_LOCATIONS.reduce((acc, location) => {
            acc[location.datasetKey] = location;
            return acc;
        }, {})
    );

    function isLeapYear(year) {
        return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    }

    function isValidISODateString(dateStr) {
        if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;
        const year = (dateStr.charCodeAt(0) - 48) * 1000 + (dateStr.charCodeAt(1) - 48) * 100 + (dateStr.charCodeAt(2) - 48) * 10 + (dateStr.charCodeAt(3) - 48);
        const month = (dateStr.charCodeAt(5) - 48) * 10 + (dateStr.charCodeAt(6) - 48);
        const day = (dateStr.charCodeAt(8) - 48) * 10 + (dateStr.charCodeAt(9) - 48);
        if (year < 1000 || month < 1 || month > 12 || day < 1) return false;
        const monthLengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        return day <= monthLengths[month - 1];
    }

    function isNorthAmericaCountry(countryCode) {
        return typeof countryCode === 'string' && NORTH_AMERICA_COUNTRY_CODES.has(countryCode.toUpperCase());
    }

    function getCalendarificRequestTypes(countryCode, scope = 'national') {
        if (scope === 'local') {
            return CALENDARIFIC_LOCAL_TYPES;
        }
        return isNorthAmericaCountry(countryCode)
            ? CALENDARIFIC_NATIONAL_TYPES
            : CALENDARIFIC_GULF_NATIONAL_TYPES;
    }

    function collectHolidayTypes(holiday) {
        if (!holiday || typeof holiday !== 'object') return [];
        if (Array.isArray(holiday.type)) {
            return holiday.type
                .filter((entry) => typeof entry === 'string')
                .map((entry) => entry.trim())
                .filter(Boolean);
        }
        if (typeof holiday.type === 'string' && holiday.type.trim()) {
            return [holiday.type.trim()];
        }
        return [];
    }

    function selectCalendarificType(holiday) {
        const types = collectHolidayTypes(holiday);
        const nationalMatch = types.find((entry) => NATIONAL_PUBLIC_HOLIDAY_TYPE_REGEX.test(entry));
        if (nationalMatch) return nationalMatch;
        const localMatch = types.find((entry) => LOCAL_PUBLIC_HOLIDAY_TYPE_REGEX.test(entry));
        if (localMatch) return localMatch;
        if (types.length > 0) return types[0];
        if (typeof holiday?.primary_type === 'string' && holiday.primary_type.trim()) {
            return holiday.primary_type.trim();
        }
        return 'national';
    }

    function isRestrictedGeographicScope(holiday) {
        if (Array.isArray(holiday.states) && holiday.states.length > 0) {
            return true;
        }
        if (typeof holiday.states === 'string') {
            const normalizedStates = holiday.states.trim().toLowerCase();
            if (normalizedStates && normalizedStates !== 'all') {
                return true;
            }
        }
        if (typeof holiday.locations === 'string') {
            const normalizedLocations = holiday.locations.trim().toLowerCase();
            if (normalizedLocations && normalizedLocations !== 'all') {
                return true;
            }
        }
        return false;
    }

    /**
     * Determines whether a provider holiday entry represents an actual public holiday
     * day off for vacation planning. For Canada (CA) and the United States (US / US-*),
     * filters out non-holiday observances, religious-only observances, optional/restricted
     * holidays, half-days, seasonal/clock markers, and (for national scope) regional-only dates.
     */
    function isPlanningPublicHoliday(holiday, options = {}) {
        if (!holiday || typeof holiday !== 'object') return false;

        const countryCode = typeof options.countryCode === 'string'
            ? options.countryCode.toUpperCase()
            : '';
        if (!isNorthAmericaCountry(countryCode)) {
            return true;
        }

        const scope = options.scope === 'local' ? 'local' : 'national';
        const name = typeof holiday.name === 'string' ? holiday.name.trim() : '';
        if (name && NON_HOLIDAY_NAME_REGEX.test(name)) {
            return false;
        }

        if (scope === 'national' && isRestrictedGeographicScope(holiday)) {
            return false;
        }

        const types = collectHolidayTypes(holiday);
        const rawPrimary = typeof holiday.primary_type === 'string'
            ? holiday.primary_type
            : (typeof holiday.primaryType === 'string' ? holiday.primaryType : '');
        const primaryType = rawPrimary.trim();

        const allowedRegex = scope === 'local'
            ? LOCAL_PUBLIC_HOLIDAY_TYPE_REGEX
            : NATIONAL_PUBLIC_HOLIDAY_TYPE_REGEX;

        if (primaryType) {
            if (
                NON_HOLIDAY_TYPE_REGEX.test(primaryType) ||
                RELIGIOUS_TYPE_REGEX.test(primaryType) ||
                !allowedRegex.test(primaryType)
            ) {
                return false;
            }
        }

        if (types.some((entry) => NON_HOLIDAY_TYPE_REGEX.test(entry))) {
            return false;
        }

        const combinedTypes = primaryType ? [primaryType, ...types] : types;
        if (combinedTypes.length === 0) {
            return true;
        }

        return combinedTypes.some((entry) => allowedRegex.test(entry));
    }

    function toUtcIsoDate(date) {
        return date.toISOString().slice(0, 10);
    }

    function observedDate(year, month, day) {
        const date = new Date(Date.UTC(year, month, day));
        const dayOfWeek = date.getUTCDay();

        if (dayOfWeek === 6) {
            date.setUTCDate(date.getUTCDate() - 1);
        } else if (dayOfWeek === 0) {
            date.setUTCDate(date.getUTCDate() + 1);
        }

        return date;
    }

    function nthWeekdayOfMonth(year, month, dayOfWeek, occurrence) {
        const firstDay = new Date(Date.UTC(year, month, 1));
        const offset = (dayOfWeek - firstDay.getUTCDay() + 7) % 7;
        return new Date(Date.UTC(year, month, 1 + offset + ((occurrence - 1) * 7)));
    }

    function lastWeekdayOfMonth(year, month, dayOfWeek) {
        const lastDay = new Date(Date.UTC(year, month + 1, 0));
        const offset = (lastDay.getUTCDay() - dayOfWeek + 7) % 7;
        lastDay.setUTCDate(lastDay.getUTCDate() - offset);
        return lastDay;
    }

    function createUsFederalHoliday(date, name) {
        return {
            date: toUtcIsoDate(date),
            name,
            type: 'federal',
            source: US_FEDERAL_HOLIDAY_SOURCE
        };
    }

    /**
     * Returns the observed U.S. federal holidays that fall within a calendar year.
     * The following year's New Year's Day is included when its Friday observance
     * falls on 31 December, because the planner groups holidays by calendar date.
     */
    function getUsFederalHolidays(year) {
        const candidates = [
            createUsFederalHoliday(observedDate(year, 0, 1), "New Year's Day"),
            createUsFederalHoliday(nthWeekdayOfMonth(year, 0, 1, 3), 'Birthday of Martin Luther King, Jr.'),
            createUsFederalHoliday(nthWeekdayOfMonth(year, 1, 1, 3), "Washington's Birthday"),
            createUsFederalHoliday(lastWeekdayOfMonth(year, 4, 1), 'Memorial Day'),
            createUsFederalHoliday(observedDate(year, 5, 19), 'Juneteenth National Independence Day'),
            createUsFederalHoliday(observedDate(year, 6, 4), 'Independence Day'),
            createUsFederalHoliday(nthWeekdayOfMonth(year, 8, 1, 1), 'Labor Day'),
            createUsFederalHoliday(nthWeekdayOfMonth(year, 9, 1, 2), 'Columbus Day'),
            createUsFederalHoliday(observedDate(year, 10, 11), 'Veterans Day'),
            createUsFederalHoliday(nthWeekdayOfMonth(year, 10, 4, 4), 'Thanksgiving Day'),
            createUsFederalHoliday(observedDate(year, 11, 25), 'Christmas Day'),
            createUsFederalHoliday(observedDate(year + 1, 0, 1), "New Year's Day")
        ];
        const yearPrefix = `${year}-`;

        return candidates
            .filter((holiday) => holiday.date.startsWith(yearPrefix))
            .sort((a, b) => a.date.localeCompare(b.date));
    }

    const exported = Object.freeze({
        CALENDARIFIC_GULF_NATIONAL_TYPES,
        CALENDARIFIC_LOCAL_TYPES,
        CALENDARIFIC_NATIONAL_TYPES,
        COUNTRY_LEVEL_DATASET_LOCATIONS,
        DATASET_LOCATIONS,
        DATASET_LOCATION_BY_KEY,
        DATE_REGEX,
        GULF_DATASET_LOCATIONS,
        US_NATIONAL_BASELINE,
        US_STATE_DATASET_LOCATIONS,
        US_STATE_DEFINITIONS,
        getCalendarificRequestTypes,
        getUsFederalHolidays,
        isLeapYear,
        isNorthAmericaCountry,
        isPlanningPublicHoliday,
        isValidISODateString,
        selectCalendarificType
    });

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = exported;
    } else if (root) {
        root.AntiLearnHolidayShared = exported;
    }
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this)));
