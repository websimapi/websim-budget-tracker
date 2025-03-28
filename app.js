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
    nextPayDate: null, // Should be stored as 'yyyy-MM-dd' string
    basePay: 0,
    initialBalance: 0,
    currencySymbol: '$',
    dateFormat: 'yyyy-MM-dd',
    displayDateFormat: 'MMM dd, yyyy', // Format for user display
};

// --- State ---
let transactions = [];
let appConfig = { ...DEFAULT_CONFIG };
let currentFilterDate = new Date(); // Date object representing the month/year being viewed

// --- DOM Elements ---
// Config Section
const initialBalanceInput = document.getElementById('initial-balance');
const payFrequencySelect = document.getElementById('pay-frequency');
const nextPayDateInput = document.getElementById('next-pay-date');
const basePayInput = document.getElementById('base-pay');
const saveConfigBtn = document.getElementById('save-config-btn');
const configStatusEl = document.getElementById('config-status');

// Summary Section (add later as needed)
const currentMonthYearEl = document.getElementById('current-month-year');
// ... other summary elements

// Transactions Section (add later as needed)
const filterMonthInput = document.getElementById('filter-month');
// ... other transaction elements

// Modal Elements (add later as needed)
// ... modal elements

// Global Error Display
const globalErrorDisplay = document.getElementById('global-error-display');

// --- Utility Functions ---

/**
 * Displays a status message in a designated element.
 * @param {HTMLElement} element The element to display the message in.
 * @param {string} message The message text.
 * @param {boolean} isError If true, displays an error style; otherwise, success style.
 * @param {number} duration How long to display the message in milliseconds (0 = indefinitely).
 */
function showStatusMessage(element, message, isError = false, duration = 3000) {
    if (!element) return;
    element.textContent = message;
    element.className = 'status-message'; // Reset classes
    element.classList.add(isError ? 'error' : 'success');
    element.style.display = 'block';

    if (duration > 0) {
        setTimeout(() => {
            element.style.display = 'none';
            element.textContent = '';
        }, duration);
    }
}

/**
 * Formats a number as currency.
 * @param {number} amount The number to format.
 * @returns {string} Formatted currency string.
 */
function formatCurrency(amount) {
    return `${appConfig.currencySymbol}${Number(amount).toFixed(2)}`;
}

/**
 * Parses a date string using the app's configured format.
 * Returns null if invalid.
 * @param {string} dateString
 * @returns {Date | null}
 */
function parseAppDate(dateString) {
    if (!dateString) return null;
    const parsed = parse(dateString, appConfig.dateFormat, new Date());
    return isValid(parsed) ? parsed : null;
}

/**
 * Formats a Date object using the app's configured display format.
 * @param {Date} dateObject
 * @returns {string}
 */
function formatAppDate(dateObject) {
    if (!isValid(dateObject)) return 'Invalid Date';
    return format(dateObject, appConfig.displayDateFormat);
}

/**
 * Formats a Date object for use in date input fields (YYYY-MM-DD).
 * @param {Date} dateObject
 * @returns {string}
 */
function formatDateForInput(dateObject) {
    if (!isValid(dateObject)) return '';
    return format(dateObject, 'yyyy-MM-dd');
}


// --- Configuration Functions ---

/**
 * Saves the current app configuration to local storage.
 */
function saveConfig() {
    console.log('Attempting to save configuration...');
    try {
        const nextPayDateValue = nextPayDateInput.value;
        const parsedDate = parseAppDate(nextPayDateValue);

        if (nextPayDateValue && !parsedDate) {
            showStatusMessage(configStatusEl, 'Invalid Next Pay Date format. Please use YYYY-MM-DD.', true);
            return;
        }

        const newConfig = {
            ...appConfig, // Preserve existing keys like currencySymbol, dateFormat etc.
            initialBalance: parseFloat(initialBalanceInput.value) || 0,
            payFrequency: payFrequencySelect.value,
            nextPayDate: nextPayDateValue || null, // Store as string or null
            basePay: parseFloat(basePayInput.value) || 0,
        };

        appConfig = newConfig; // Update global state

        localStorage.setItem(STORAGE_KEYS.APP_CONFIG, JSON.stringify(appConfig));
        console.log('Configuration saved:', appConfig);
        showStatusMessage(configStatusEl, 'Configuration saved successfully!', false);

        // Optionally, trigger updates that depend on config (e.g., summary)
        // updateSummary();
        // renderTransactions(); // If pay info affects display/generation

    } catch (error) {
        console.error("Error saving configuration:", error);
        showStatusMessage(configStatusEl, 'Failed to save configuration.', true);
        // Consider displaying more specific error from `error` object if needed
    }
}

/**
 * Loads configuration from local storage or uses defaults.
 */
function loadConfig() {
    console.log('Loading configuration...');
    const savedConfig = localStorage.getItem(STORAGE_KEYS.APP_CONFIG);
    if (savedConfig) {
        try {
            const parsedConfig = JSON.parse(savedConfig);
            // Merge with defaults to ensure all keys exist and handle potential old formats
            appConfig = { ...DEFAULT_CONFIG, ...parsedConfig };
            console.log('Configuration loaded from storage:', appConfig);
        } catch (error) {
            console.error("Error parsing saved configuration:", error);
            appConfig = { ...DEFAULT_CONFIG }; // Fallback to defaults
            showGlobalError("Could not load saved settings. Using defaults.");
        }
    } else {
        appConfig = { ...DEFAULT_CONFIG }; // Use defaults if nothing is saved
        console.log('No saved configuration found. Using defaults.');
    }
    // Display the loaded/default config in the form
    displayConfig();
}

/**
 * Updates the configuration form fields with current appConfig values.
 */
function displayConfig() {
    initialBalanceInput.value = appConfig.initialBalance.toFixed(2);
    payFrequencySelect.value = appConfig.payFrequency;
    nextPayDateInput.value = appConfig.nextPayDate || ''; // Handles null case
    basePayInput.value = appConfig.basePay.toFixed(2);
    console.log('Configuration displayed in form.');
}


// --- Transaction Functions --- (Placeholders for now)
function loadTransactions() {
    // TODO: Load transactions from local storage
    console.log("Load transactions placeholder");
}

function saveTransactions() {
    // TODO: Save transactions to local storage
    console.log("Save transactions placeholder");
}

function renderTransactions() {
    // TODO: Display transactions in the table
    console.log("Render transactions placeholder");
}

// --- Summary Functions --- (Placeholders for now)
function updateSummary() {
    // TODO: Calculate and display summary data
    console.log("Update summary placeholder");
    currentMonthYearEl.textContent = format(currentFilterDate, 'MMMM yyyy');
}

// --- Global Error Handling ---
function showGlobalError(message) {
    globalErrorDisplay.textContent = message;
    globalErrorDisplay.style.display = 'block';
}

function hideGlobalError() {
    globalErrorDisplay.textContent = '';
    globalErrorDisplay.style.display = 'none';
}


// --- Initialization ---
function initApp() {
    console.log("Initializing Budget Tracker App...");
    hideGlobalError(); // Clear any previous global errors

    // Setup Event Listeners
    saveConfigBtn.addEventListener('click', saveConfig);

    // Add other event listeners here (e.g., for modal, filter, add transaction button)


    // Load initial data
    loadConfig(); // Load config first as other parts might depend on it
    loadTransactions();

    // Initial Render
    updateSummary();
    renderTransactions();

    console.log("App Initialized.");
}

// --- Run Application ---
// Ensures the DOM is fully loaded before running the app
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}