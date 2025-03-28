import {
    format, parseISO, addWeeks, addMonths, startOfMonth, endOfMonth, isWithinInterval, compareAsc,
    compareDesc, getDaysInMonth, setDate, lastDayOfMonth, addYears, startOfYear, endOfYear,
    isBefore, isEqual, isValid, parse, addDays, getDate, isAfter, startOfDay
} from 'date-fns';

// --- Constants & Config ---
const STORAGE_KEYS = {
    TRANSACTIONS: 'budgetTransactions_v2',
    APP_CONFIG: 'budgetAppConfig_v2'
};

const DEFAULT_CONFIG = {
    payFrequency: 'bi-weekly',
    nextPayDate: null,
    basePay: 0,
    initialBalance: 0, // This will represent the balance *at the start of tracking* or a known point.
    currencySymbol: '$',
    dateFormat: 'yyyy-MM-dd',
    displayDateFormat: 'MMM dd, yyyy', // Format for user display
};

// --- State ---
let transactions = [];
let appConfig = { ...DEFAULT_CONFIG };
let currentFilterDate = new Date(); // Date object representing the month/year being viewed

// Rest of the updated code as per the given plan