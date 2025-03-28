import { format, parseISO, addWeeks, addMonths, startOfMonth, endOfMonth, isWithinInterval, compareAsc, nextWednesday } from 'date-fns'; // Using nextWednesday temporarily for bi-weekly example, need refinement
import { config } from './config.js';

// State
let transactions = [];
let appConfig = {
    payFrequency: config.defaultPayFrequency,
    nextPayDate: null,
    basePay: config.defaultBasePay,
    initialBalance: config.defaultInitialBalance
};

// DOM Elements
const currentBalanceEl = document.getElementById('current-balance');
const expectedIncomeEl = document.getElementById('expected-income');
const totalExpensesEl = document.getElementById('total-expenses');
const projectedBalanceEl = document.getElementById('projected-balance');
const transactionListEl = document.getElementById('transaction-list');
const addTransactionBtn = document.getElementById('add-transaction-btn');
const transactionModal = document.getElementById('transaction-modal');
const closeModalBtn = transactionModal.querySelector('.close-btn');
const transactionForm = document.getElementById('transaction-form');
const transactionIdInput = document.getElementById('transaction-id');
const transactionDateInput = document.getElementById('transaction-date');
const transactionDescriptionInput = document.getElementById('transaction-description');
const transactionCategoryInput = document.getElementById('transaction-category');
const transactionAmountInput = document.getElementById('transaction-amount');
const transactionTypeInput = document.getElementById('transaction-type');
const categorySuggestionsEl = document.getElementById('category-suggestions');

// Config Elements
const payFrequencySelect = document.getElementById('pay-frequency');
const nextPayDateInput = document.getElementById('next-pay-date');
const basePayInput = document.getElementById('base-pay');
const initialBalanceInput = document.getElementById('initial-balance');
const saveConfigBtn = document.getElementById('save-config-btn');

// --- Utility Functions ---

const formatCurrency = (amount) => {
    return `${config.currencySymbol}${amount.toFixed(2)}`;
};

const formatDate = (date) => {
    if (!date) return '';
    return format(date instanceof Date ? date : parseISO(date), config.dateFormat);
};

const saveToLocalStorage = (key, data) => {
    localStorage.setItem(key, JSON.stringify(data));
};

const loadFromLocalStorage = (key) => {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
};

// --- Core Logic ---

const calculateSummary = () => {
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    // Filter transactions for the current month
    const thisMonthTransactions = transactions.filter(t => {
        const tDate = parseISO(t.date);
        return isWithinInterval(tDate, { start: monthStart, end: monthEnd });
    });

    const incomeThisMonth = thisMonthTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);

    const expensesThisMonth = thisMonthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);

    // Calculate expected income based on pay schedule
    let expectedTotalIncome = 0;
    if (appConfig.nextPayDate && appConfig.basePay > 0) {
        const nextPay = parseISO(appConfig.nextPayDate);
        // Basic calculation - assumes regular paydays within the month
        // Needs refinement for different frequencies (semi-monthly etc.)
        // This is a simplified version
        let payDateCursor = nextPay;
        while(isWithinInterval(payDateCursor, { start: monthStart, end: monthEnd })) {
            expectedTotalIncome += appConfig.basePay;
            // Advance cursor based on frequency (simplified)
             if (appConfig.payFrequency === 'weekly') {
                payDateCursor = addWeeks(payDateCursor, 1);
            } else if (appConfig.payFrequency === 'bi-weekly') {
                 payDateCursor = addWeeks(payDateCursor, 2);
             } else if (appConfig.payFrequency === 'monthly') {
                 payDateCursor = addMonths(payDateCursor, 1);
             } else if (appConfig.payFrequency === 'semi-monthly') {
                // More complex: typically 15th and last day, or similar fixed dates
                 // Placeholder: add 2 weeks for now, needs better logic
                 payDateCursor = addWeeks(payDateCursor, 2);
             } else {
                break; // Should not happen
            }
        }
         // Add base pay if the configured *next* pay date falls in the current month, even if loop didn't catch it initially
         if (isWithinInterval(nextPay, { start: monthStart, end: monthEnd }) && expectedTotalIncome === 0) {
             expectedTotalIncome += appConfig.basePay;
         }

    }


    // Calculate current balance (starting balance + all income - all expenses up to today)
    let runningBalance = appConfig.initialBalance;
    transactions
        .sort((a, b) => compareAsc(parseISO(a.date), parseISO(b.date))) // Ensure chronological order
        .forEach(t => {
            if (t.type === 'income') {
                runningBalance += t.amount;
            } else {
                runningBalance -= t.amount;
            }
        });

    const currentBalance = runningBalance;
    const projectedBalance = currentBalance + (expectedTotalIncome - incomeThisMonth) - (expensesThisMonth); // Rough projection


    // Update UI
    currentBalanceEl.textContent = formatCurrency(currentBalance);
    expectedIncomeEl.textContent = formatCurrency(expectedTotalIncome); // Display calculated expected income
    totalExpensesEl.textContent = formatCurrency(expensesThisMonth);
    // Projected needs refinement - for now, simple current + remaining expected income - already known expenses
     projectedBalanceEl.textContent = formatCurrency(currentBalance + (expectedTotalIncome - incomeThisMonth)); // Simplified projection


};

const renderTransactions = () => {
    transactionListEl.innerHTML = ''; // Clear existing rows
    transactions
        .sort((a, b) => compareAsc(parseISO(b.date), parseISO(a.date))) // Sort by date descending
        .forEach(transaction => {
            const row = transactionListEl.insertRow();
            row.innerHTML = `
                <td>${formatDate(transaction.date)}</td>
                <td>${transaction.description}</td>
                <td>${transaction.category}</td>
                <td>${formatCurrency(transaction.amount)}</td>
                <td>${transaction.type}</td>
                <td>
                    <button class="edit-btn" data-id="${transaction.id}">Edit</button>
                    <button class="delete-btn" data-id="${transaction.id}">Delete</button>
                </td>
            `;
            row.querySelector('.edit-btn').addEventListener('click', () => openEditModal(transaction.id));
            row.querySelector('.delete-btn').addEventListener('click', () => deleteTransaction(transaction.id));
        });

    updateCategorySuggestions();
    calculateSummary(); // Recalculate summary whenever transactions change
};


const addTransaction = (transaction) => {
    transactions.push({ ...transaction, id: Date.now().toString() }); // Simple unique ID
    saveToLocalStorage(config.storageKeys.transactions, transactions);
    renderTransactions();
};

const updateTransaction = (updatedTransaction) => {
    transactions = transactions.map(t =>
        t.id === updatedTransaction.id ? { ...t, ...updatedTransaction } : t
    );
    saveToLocalStorage(config.storageKeys.transactions, transactions);
    renderTransactions();
};

const deleteTransaction = (id) => {
    if (confirm('Are you sure you want to delete this transaction?')) {
        transactions = transactions.filter(t => t.id !== id);
        saveToLocalStorage(config.storageKeys.transactions, transactions);
        renderTransactions();
    }
};

const updateCategorySuggestions = () => {
    const categories = [...new Set(transactions.map(t => t.category))];
    categorySuggestionsEl.innerHTML = categories.map(c => `<option value="${c}">`).join('');
};


// --- Modal Handling ---

const openModal = () => {
    transactionModal.style.display = 'block';
    // Set default date to today
    transactionDateInput.value = format(new Date(), 'yyyy-MM-dd');
    transactionIdInput.value = ''; // Clear ID for new transaction
    transactionForm.reset(); // Clear form fields
     transactionDateInput.value = format(new Date(), 'yyyy-MM-dd'); // Reset date after form reset
};

const openEditModal = (id) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    transactionIdInput.value = transaction.id;
    transactionDateInput.value = formatDate(transaction.date); // Ensure correct format for input type=date
    transactionDescriptionInput.value = transaction.description;
    transactionCategoryInput.value = transaction.category;
    transactionAmountInput.value = transaction.amount;
    transactionTypeInput.value = transaction.type;

    transactionModal.style.display = 'block';
};

const closeModal = () => {
    transactionModal.style.display = 'none';
    transactionForm.reset();
    transactionIdInput.value = ''; // Ensure ID is cleared
};

// --- Configuration Handling ---

const loadConfig = () => {
    const savedConfig = loadFromLocalStorage(config.storageKeys.appConfig);
    if (savedConfig) {
        appConfig = { ...appConfig, ...savedConfig };
    }
    // Update UI elements with loaded/default config
    payFrequencySelect.value = appConfig.payFrequency;
    nextPayDateInput.value = appConfig.nextPayDate ? appConfig.nextPayDate : '';
    basePayInput.value = appConfig.basePay;
    initialBalanceInput.value = appConfig.initialBalance;
};

const saveConfig = () => {
     const newConfig = {
         payFrequency: payFrequencySelect.value,
         // Ensure date is stored in ISO format (yyyy-MM-dd) if selected
         nextPayDate: nextPayDateInput.value ? parseISO(nextPayDateInput.value).toISOString().split('T')[0] : null,
         basePay: parseFloat(basePayInput.value) || 0,
         initialBalance: parseFloat(initialBalanceInput.value) || 0,
     };

    // Basic validation
    if (newConfig.nextPayDate && isNaN(parseISO(newConfig.nextPayDate))) {
        alert("Invalid Next Pay Date format.");
        return;
    }
    if (newConfig.basePay < 0) {
         alert("Base Pay cannot be negative.");
         return;
     }


    appConfig = { ...appConfig, ...newConfig };
    saveToLocalStorage(config.storageKeys.appConfig, appConfig);
    alert('Configuration saved!');
    calculateSummary(); // Recalculate summary with new config
};


// --- Event Listeners ---

addTransactionBtn.addEventListener('click', openModal);
closeModalBtn.addEventListener('click', closeModal);
window.addEventListener('click', (event) => {
    if (event.target === transactionModal) {
        closeModal();
    }
});

transactionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const transactionData = {
        id: transactionIdInput.value || null, // Keep null if new
        date: transactionDateInput.value, // Already in yyyy-MM-dd
        description: transactionDescriptionInput.value.trim(),
        category: transactionCategoryInput.value.trim(),
        amount: parseFloat(transactionAmountInput.value),
        type: transactionTypeInput.value,
    };

    if (!transactionData.description || !transactionData.category || isNaN(transactionData.amount) || transactionData.amount <= 0) {
        alert('Please fill in all fields correctly (Amount must be positive).');
        return;
    }

    if (transactionData.id) {
        updateTransaction(transactionData);
    } else {
        // Remove id property before adding if it's null
        delete transactionData.id;
        addTransaction(transactionData);
    }

    closeModal();
});

saveConfigBtn.addEventListener('click', saveConfig);

// --- Initialization ---

const init = () => {
    loadConfig(); // Load config first
    const storedTransactions = loadFromLocalStorage(config.storageKeys.transactions);
    if (storedTransactions) {
        // Basic data migration/validation: Ensure amount is a number
         transactions = storedTransactions.map(t => ({
             ...t,
             amount: parseFloat(t.amount) || 0 // Ensure amount is numeric
         }));
    } else {
        transactions = [];
    }
    renderTransactions(); // Render initial data
    // calculateSummary() is called within renderTransactions
};

init(); // Start the application
`````` index.html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Budget Tracker</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <h1>Budget Tracker</h1>

    <div id="app">
        <section id="config-section">
            <h2>Configuration</h2>
            <div class="config-grid">
                <div>
                    <label for="initial-balance">Current Account Balance:</label>
                    <input type="number" id="initial-balance" step="0.01" placeholder="0.00">
                </div>
                <div>
                    <label for="pay-frequency">Pay Frequency:</label>
                    <select id="pay-frequency">
                        <option value="weekly">Weekly</option>
                        <option value="bi-weekly">Bi-Weekly</option>
                        <option value="semi-monthly">Semi-Monthly</option>
                        <option value="monthly">Monthly</option>
                    </select>
                </div>
                <div>
                    <label for="next-pay-date">Next Pay Date:</label>
                    <input type="date" id="next-pay-date">
                </div>
                 <div>
                    <label for="base-pay">Base Pay Amount (per period):</label>
                    <input type="number" id="base-pay" step="0.01" placeholder="0.00">
                </div>
            </div>
            <button id="save-config-btn">Save Configuration</button>
            <p id="config-status" class="status-message"></p>
        </section>

        <section id="summary">
            <h2>Current Month Summary (<span id="current-month-year">Month Year</span>)</h2>
             <div class="summary-grid">
                <p>Starting Balance: <span id="month-start-balance">$0.00</span></p>
                <p>Income Received: <span id="income-received">$0.00</span></p>
                <p>Expenses Paid: <span id="expenses-paid">$0.00</span></p>
                <p>Current Balance: <span id="current-balance">$0.00</span></p>
                <p>Expected Income: <span id="expected-income">$0.00</span></p>
                <p>Remaining Expenses: <span id="remaining-expenses">$0.00</span></p>
                <p>Projected End Balance: <span id="projected-balance">$0.00</span></p>
            </div>
        </section>

        <section id="transactions">
            <h2>Transactions</h2>
             <div class="transaction-controls">
                <button id="add-transaction-btn">Add Transaction</button>
                <input type="month" id="filter-month" title="Filter by Month">
            </div>
            <table id="transaction-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Description</th>
                        <th>Category</th>
                        <th>Amount</th>
                        <th>Type</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody id="transaction-list">
                    <!-- Transactions will be loaded here -->
                </tbody>
                 <tfoot>
                    <tr>
                        <td colspan="3">Totals for <span class="filter-month-display">Current Month</span>:</td>
                        <td id="table-totals"></td>
                        <td colspan="2"></td>
                    </tr>
                </tfoot>
            </table>
        </section>

         <div id="transaction-modal" class="modal">
            <div class="modal-content">
                <span class="close-btn">&times;</span>
                <h2>Add/Edit Transaction</h2>
                <form id="transaction-form">
                    <input type="hidden" id="transaction-id">
                    <div>
                        <label for="transaction-date">Date:</label>
                        <input type="date" id="transaction-date" required>
                    </div>
                    <div>
                        <label for="transaction-description">Description:</label>
                        <input type="text" id="transaction-description" required>
                    </div>
                    <div>
                        <label for="transaction-category">Category:</label>
                        <input type="text" id="transaction-category" list="category-suggestions" required placeholder="e.g., Groceries, Rent, Salary">
                        <datalist id="category-suggestions">
                            <!-- Dynamic category suggestions -->
                        </datalist>
                    </div>
                     <div>
                        <label for="transaction-amount">Amount:</label>
                        <input type="number" id="transaction-amount" step="0.01" min="0.01" required placeholder="0.00">
                    </div>
                    <div>
                        <label for="transaction-type">Type:</label>
                        <select id="transaction-type" required>
                            <option value="expense">Expense</option>
                            <option value="income">Income</option>
                        </select>
                     </div>
                     <div>
                         <label for="transaction-recurring">Recurring?</label>
                         <input type="checkbox" id="transaction-recurring">
                         <select id="transaction-recur-freq" disabled>
                            <option value="">Frequency</option>
                            <option value="weekly">Weekly</option>
                            <option value="bi-weekly">Bi-Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="yearly">Yearly</option>
                        </select>
                    </div>
                    <button type="submit" id="save-transaction-btn">Save Transaction</button>
                     <p id="modal-status" class="status-message error"></p>
                </form>
            </div>
        </div>
    </div>

    <script type="importmap">
      {
        "imports": {
          "date-fns": "https://cdn.jsdelivr.net/npm/date-fns@3.6.0/esm/index.js"
        }
      }
    </script>
    <!-- No separate config.js needed for now, defaults in app.js -->
    <script type="module" src="app.js"></script>
</body>
</html>

import {
    format, parseISO, addWeeks, addMonths, startOfMonth, endOfMonth, isWithinInterval, compareAsc,
    compareDesc, getDaysInMonth, setDate, lastDayOfMonth, addYears, startOfYear, endOfYear,
    isBefore, isEqual, isValid, parse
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

// --- DOM Elements ---
// Config
const initialBalanceInput = document.getElementById('initial-balance');
const payFrequencySelect = document.getElementById('pay-frequency');
const nextPayDateInput = document.getElementById('next-pay-date');
const basePayInput = document.getElementById('base-pay');
const saveConfigBtn = document.getElementById('save-config-btn');
const configStatusEl = document.getElementById('config-status');
// Summary
const currentMonthYearEl = document.getElementById('current-month-year');
const monthStartBalanceEl = document.getElementById('month-start-balance');
const incomeReceivedEl = document.getElementById('income-received');
const expensesPaidEl = document.getElementById('expenses-paid');
const currentBalanceEl = document.getElementById('current-balance'); // This will be the *actual* current balance regardless of month filter
const expectedIncomeEl = document.getElementById('expected-income');
const remainingExpensesEl = document.getElementById('remaining-expenses'); // For recurring/future expenses in month
const projectedBalanceEl = document.getElementById('projected-balance'); // Projected end of *filtered* month balance
// Transactions
const addTransactionBtn = document.getElementById('add-transaction-btn');
const filterMonthInput = document.getElementById('filter-month');
const transactionListEl = document.getElementById('transaction-list');
const tableTotalsEl = document.getElementById('table-totals');
const filterMonthDisplayEls = document.querySelectorAll('.filter-month-display');
// Modal
const transactionModal = document.getElementById('transaction-modal');
const closeModalBtn = transactionModal.querySelector('.close-btn');
const transactionForm = document.getElementById('transaction-form');
const transactionIdInput = document.getElementById('transaction-id');
const transactionDateInput = document.getElementById('transaction-date');
const transactionDescriptionInput = document.getElementById('transaction-description');
const transactionCategoryInput = document.getElementById('transaction-category');
const transactionAmountInput = document.getElementById('transaction-amount');
const transactionTypeInput = document.getElementById('transaction-type');
const transactionRecurringCheckbox = document.getElementById('transaction-recurring');
const transactionRecurFreqSelect = document.getElementById('transaction-recur-freq');
const categorySuggestionsEl = document.getElementById('category-suggestions');
const saveTransactionBtn = document.getElementById('save-transaction-btn');
const modalStatusEl = document.getElementById('modal-status');


// --- Utility Functions ---

const formatCurrency = (amount) => {
    if (typeof amount !== 'number' || isNaN(amount)) {
       // console.warn("Invalid amount for formatting:", amount);
        amount = 0;
    }
    return `${appConfig.currencySymbol}${amount.toFixed(2)}`;
};

const formatDate = (date, fmt = appConfig.dateFormat) => {
    if (!date) return '';
    try {
        const dateObj = typeof date === 'string' ? parseISO(date) : date;
        return isValid(dateObj) ? format(dateObj, fmt) : '';
    } catch (e) {
        console.error("Error formatting date:", date, e);
        return '';
    }
};

const parseDate = (dateString) => {
    // Handles both yyyy-MM-dd and potential display formats if needed later
    if (!dateString) return null;
    let date = parseISO(dateString); // Primary format
    if (!isValid(date)) {
        // Add other parse attempts if necessary
        date = parse(dateString, appConfig.displayDateFormat, new Date());
    }
     if (!isValid(date)) {
         // Try simple MM/dd/yyyy
         date = parse(dateString, 'MM/dd/yyyy', new Date());
     }
    return isValid(date) ? date : null;
}


const saveToLocalStorage = (key, data) => {
    try {
        localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
        console.error("Error saving to local storage:", e);
        // Optionally notify user
    }
};

const loadFromLocalStorage = (key) => {
    try {
        const data = localStorage.getItem(key);
        return data ? JSON.parse(data) : null;
    } catch (e) {
        console.error("Error loading from local storage:", e);
        return null;
    }
};

const showStatusMessage = (element, message, type = 'error', duration = 3000) => {
    element.textContent = message;
    element.className = `status-message ${type}`; // Reset classes and add type
    element.style.display = 'block'; // Ensure visibility if previously hidden
    if (duration > 0) {
        setTimeout(() => {
            element.textContent = '';
            element.style.display = 'none';
        }, duration);
    }
};

// --- Core Logic ---

/** Calculates the actual balance up to a given date (or now if null) */
const calculateBalanceAsOf = (date = new Date()) => {
    let balance = appConfig.initialBalance;
    transactions
        .filter(t => !isAfter(parseISO(t.date), date)) // Only transactions on or before the date
        .sort((a, b) => compareAsc(parseISO(a.date), parseISO(b.date)))
        .forEach(t => {
            balance += (t.type === 'income' ? t.amount : -t.amount);
        });
    return balance;
};

const calculateSummary = () => {
    const filterStart = startOfMonth(currentFilterDate);
    const filterEnd = endOfMonth(currentFilterDate);

    // Update summary header month/year
    currentMonthYearEl.textContent = format(currentFilterDate, 'MMMM yyyy');
    filterMonthDisplayEls.forEach(el => el.textContent = format(currentFilterDate, 'MMMM yyyy'));


    // 1. Balance at the start of the filtered month
    const startBalance = calculateBalanceAsOf(addDays(filterStart, -1)); // Balance day before month starts
    monthStartBalanceEl.textContent = formatCurrency(startBalance);

    // 2. Transactions within the filtered month
    const monthTransactions = transactions.filter(t => {
        const tDate = parseISO(t.date);
        return isValid(tDate) && isWithinInterval(tDate, { start: filterStart, end: filterEnd });
    });

    const incomeInMonth = monthTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
    incomeReceivedEl.textContent = formatCurrency(incomeInMonth);

    const expensesInMonth = monthTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
    expensesPaidEl.textContent = formatCurrency(expensesInMonth);

    // 3. ACTUAL Current Balance (always up to today)
    const actualCurrentBalance = calculateBalanceAsOf(new Date());
    currentBalanceEl.textContent = formatCurrency(actualCurrentBalance);


    // 4. Expected Income for the filtered month (Paydays + non-paycheck income)
    let expectedTotalIncome = monthTransactions // Start with non-paycheck income already logged
         .filter(t => t.type === 'income' && t.category?.toLowerCase() !== 'paycheck') // Simple exclusion, might need refinement
         .reduce((sum, t) => sum + t.amount, 0);

    let paychecksInMonth = 0;

    if (appConfig.nextPayDate && appConfig.basePay > 0) {
        let nextPay = parseISO(appConfig.nextPayDate);
        if (isValid(nextPay)) {
            // Find the first payday *relevant* to the filtered month
            while (isBefore(nextPay, filterStart)) {
                nextPay = getNextPayDate(nextPay, appConfig.payFrequency);
                if (!isValid(nextPay)) break; // Safety break
            }

            // Iterate through paydays within the filtered month
            while (isValid(nextPay) && isWithinInterval(nextPay, { start: filterStart, end: filterEnd })) {
                 // Check if a paycheck for this *specific* date is already logged
                 const alreadyLogged = transactions.some(t =>
                     t.type === 'income' &&
                     t.category?.toLowerCase() === 'paycheck' && // Assuming paychecks are categorized as 'Paycheck'
                     isEqual(startOfDay(parseISO(t.date)), startOfDay(nextPay))
                 );

                 if (!alreadyLogged) {
                    expectedTotalIncome += appConfig.basePay;
                 } else {
                     // If logged, still add to the total, but don't double-count for projection
                     const loggedAmount = transactions.find(t =>
                         t.type === 'income' &&
                         t.category?.toLowerCase() === 'paycheck' &&
                         isEqual(startOfDay(parseISO(t.date)), startOfDay(nextPay))
                     )?.amount || 0;
                      expectedTotalIncome += loggedAmount; // Add the actual logged amount
                 }
                paychecksInMonth++;
                nextPay = getNextPayDate(nextPay, appConfig.payFrequency);
            }
        }
    }
     // Add recurring income within the month (excluding paychecks already handled)
     transactions.filter(t => t.isRecurring && t.type === 'income' && t.category?.toLowerCase() !== 'paycheck').forEach(t => {
         let recurDate = parseISO(t.date);
         while(isBefore(recurDate, filterStart)) {
            recurDate = getNextRecurDate(recurDate, t.recurFrequency);
            if (!isValid(recurDate)) break;
         }
         while(isValid(recurDate) && isWithinInterval(recurDate, {start: filterStart, end: filterEnd})) {
             const alreadyLogged = transactions.some(l =>
                 l.description === t.description && // Match recurring item
                 l.type === 'income' &&
                 isEqual(startOfDay(parseISO(l.date)), startOfDay(recurDate))
             );
             if (!alreadyLogged) {
                  expectedTotalIncome += t.amount;
             }
             recurDate = getNextRecurDate(recurDate, t.recurFrequency);
         }
     });


    expectedIncomeEl.textContent = formatCurrency(expectedTotalIncome);


    // 5. Remaining Expenses (Recurring expenses in the future of the filtered month)
     let remainingMonthExpenses = 0;
     const today = startOfDay(new Date()); // Use start of today for comparison

     transactions.filter(t => t.isRecurring && t.type === 'expense').forEach(t => {
         let recurDate = parseISO(t.date);
          // Find first occurrence within or after the filter start
         while(isBefore(recurDate, filterStart)) {
             recurDate = getNextRecurDate(recurDate, t.recurFrequency);
             if (!isValid(recurDate)) break;
         }

         // Iterate through occurrences in the filtered month
         while(isValid(recurDate) && isWithinInterval(recurDate, {start: filterStart, end: filterEnd})) {
             // Is this occurrence in the future (or today) and not already logged?
             if (isAfter(recurDate, today) || isEqual(recurDate, today)) {
                 const alreadyLogged = transactions.some(l =>
                    l.type === 'expense' &&
                    l.description === t.description && // Basic check - might need stronger ID for recurring instances
                    isEqual(startOfDay(parseISO(l.date)), startOfDay(recurDate))
                 );
                 if (!alreadyLogged) {
                     remainingMonthExpenses += t.amount;
                 }
             }
             recurDate = getNextRecurDate(recurDate, t.recurFrequency);
         }
     });
    remainingExpensesEl.textContent = formatCurrency(remainingMonthExpenses);


    // 6. Projected End of Month Balance
    // Start Balance + Expected Income - Expenses Paid - Remaining Expected Expenses
    const projectedEndBalance = startBalance + expectedTotalIncome - expensesInMonth - remainingMonthExpenses;
    projectedBalanceEl.textContent = formatCurrency(projectedEndBalance);

    // 7. Update Table Totals (for filtered month)
    updateTableTotals(monthTransactions);
};


// Helper for Pay Date Calculation
const getNextPayDate = (currentPayDate, frequency) => {
    if (!isValid(currentPayDate)) return null;
    switch (frequency) {
        case 'weekly':
            return addWeeks(currentPayDate, 1);
        case 'bi-weekly':
            return addWeeks(currentPayDate, 2);
        case 'monthly':
            return addMonths(currentPayDate, 1);
        case 'semi-monthly': {
            // Common logic: if 1st-15th, next is 15th/EOM of *same* month. If 16th-EOM, next is 1st/15th of *next* month.
            // This requires knowing *both* paydays of the month. Simplifying: Assume paydays are roughly 2 weeks apart.
            // A more robust solution needs two specific day-of-month inputs.
            // Simple approximation: add ~15 days (or jump to next month if near end).
             const day = getDate(currentPayDate);
             const monthEndDay = getDate(lastDayOfMonth(currentPayDate));
             if (day < 15) { // If paid early in month, next is likely mid-month or end
                 const midMonth = setDate(currentPayDate, 15);
                 if(isAfter(midMonth, currentPayDate)) return midMonth;
                 return lastDayOfMonth(currentPayDate); // Or end of month
             } else { // Paid mid/late month, next is likely start or mid of next month
                  const nextMonth = addMonths(currentPayDate, 1);
                  const firstOfMonth = startOfMonth(nextMonth);
                  // Heuristic: if original was ~15th, next is ~1st. If original was EOM, next is ~15th.
                  return day < 20 ? firstOfMonth : setDate(nextMonth, 15);
             }
             // Fallback if logic fails
             // return addWeeks(currentPayDate, 2); // Approximation
        }
        default:
            return null;
    }
};
// Helper for Recurring Transaction Dates
const getNextRecurDate = (currentDate, frequency) => {
     if (!isValid(currentDate)) return null;
     switch (frequency) {
         case 'weekly': return addWeeks(currentDate, 1);
         case 'bi-weekly': return addWeeks(currentDate, 2);
         case 'monthly': return addMonths(currentDate, 1);
         case 'yearly': return addYears(currentDate, 1);
         default: return null;
     }
};


const renderTransactions = () => {
    const filterStart = startOfMonth(currentFilterDate);
    const filterEnd = endOfMonth(currentFilterDate);

    // Filter transactions for the selected month
    const filteredTransactions = transactions.filter(t => {
         const tDate = parseISO(t.date); // Ensure date is parsed correctly
         return isValid(tDate) && isWithinInterval(tDate, { start: filterStart, end: filterEnd });
    });


    transactionListEl.innerHTML = ''; // Clear existing rows
    if (filteredTransactions.length === 0) {
        transactionListEl.innerHTML = `<tr><td colspan="6">No transactions for ${format(currentFilterDate, 'MMMM yyyy')}.</td></tr>`;
    } else {
        filteredTransactions
            .sort((a, b) => compareDesc(parseISO(a.date), parseISO(b.date))) // Sort by date descending
            .forEach(transaction => {
                const row = transactionListEl.insertRow();
                row.dataset.id = transaction.id; // Add id to row for potential future use
                 row.classList.toggle('recurring-transaction', !!transaction.isRecurring); // Style recurring

                row.innerHTML = `
                    <td>${formatDate(transaction.date, appConfig.displayDateFormat)}</td>
                    <td>${transaction.description} ${transaction.isRecurring ? `<span title="Recurring ${transaction.recurFrequency}">&#x21BA;</span>` : ''}</td>
                    <td>${transaction.category}</td>
                    <td class="${transaction.type}">${formatCurrency(transaction.amount)}</td>
                    <td>${transaction.type.charAt(0).toUpperCase() + transaction.type.slice(1)}</td>
                    <td>
                        <button class="edit-btn" data-id="${transaction.id}" title="Edit">&#9998;</button>
                        <button class="delete-btn" data-id="${transaction.id}" title="Delete">&#128465;</button>
                    </td>
                `;
                 // Add event listeners directly
                 row.querySelector('.edit-btn').addEventListener('click', (e) => {
                     e.stopPropagation(); // Prevent potential row click events
                     openEditModal(transaction.id);
                 });
                 row.querySelector('.delete-btn').addEventListener('click', (e) => {
                     e.stopPropagation();
                     deleteTransaction(transaction.id);
                 });
            });
        }

    updateCategorySuggestions();
    calculateSummary(); // Recalculate summary whenever transactions are rendered (includes filtering)
};

const updateTableTotals = (filteredTransactions) => {
    const incomeTotal = filteredTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0);
    const expenseTotal = filteredTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0);
    const netTotal = incomeTotal - expenseTotal;

    tableTotalsEl.innerHTML = `
        <span class="income-total">Income: ${formatCurrency(incomeTotal)}</span>
        <span class="expense-total">Expenses: ${formatCurrency(expenseTotal)}</span>
        <span class="net-total">Net: ${formatCurrency(netTotal)}</span>
    `;
};


const addTransaction = (transaction) => {
    const newTransaction = {
        ...transaction,
         // Ensure amount is a number
         amount: parseFloat(transaction.amount) || 0,
         // Ensure date is ISO string
         date: format(parseISO(transaction.date), 'yyyy-MM-dd'), // Store consistently
         id: Date.now().toString() // Simple unique ID
    };
    transactions.push(newTransaction);
    saveToLocalStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
    renderTransactions(); // Re-render with the current filter
};

const updateTransaction = (updatedTransaction) => {
     const transactionData = {
        ...updatedTransaction,
        amount: parseFloat(updatedTransaction.amount) || 0,
        date: format(parseISO(updatedTransaction.date), 'yyyy-MM-dd'),
    };
    transactions = transactions.map(t =>
        t.id === transactionData.id ? transactionData : t
    );
    saveToLocalStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
     renderTransactions(); // Re-render with the current filter
};

const deleteTransaction = (id) => {
    const transactionToDelete = transactions.find(t => t.id === id);
    if (!transactionToDelete) return;

    if (confirm(`Delete transaction: ${transactionToDelete.description} (${formatCurrency(transactionToDelete.amount)})?`)) {
        transactions = transactions.filter(t => t.id !== id);
        saveToLocalStorage(STORAGE_KEYS.TRANSACTIONS, transactions);
        renderTransactions(); // Re-render with the current filter
    }
};

const updateCategorySuggestions = () => {
    const categories = [...new Set(transactions.map(t => t.category).filter(Boolean))].sort();
    categorySuggestionsEl.innerHTML = categories.map(c => `<option value="${c}">`).join('');
};


// --- Modal Handling ---

const openModal = () => {
    transactionForm.reset(); // Clear form fields first
    transactionIdInput.value = ''; // Clear ID for new transaction
    transactionDateInput.value = format(new Date(), appConfig.dateFormat); // Default to today
    transactionRecurringCheckbox.checked = false;
    transactionRecurFreqSelect.disabled = true;
    transactionRecurFreqSelect.value = '';
     modalStatusEl.textContent = ''; // Clear previous errors
     modalStatusEl.style.display = 'none';
    transactionModal.style.display = 'block';
    transactionDescriptionInput.focus(); // Focus description field
};

const openEditModal = (id) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    transactionForm.reset(); // Clear form fields first
    transactionIdInput.value = transaction.id;
    transactionDateInput.value = transaction.date; // Already in yyyy-MM-dd format
    transactionDescriptionInput.value = transaction.description;
    transactionCategoryInput.value = transaction.category;
    transactionAmountInput.value = transaction.amount;
    transactionTypeInput.value = transaction.type;
    transactionRecurringCheckbox.checked = !!transaction.isRecurring; // Set checkbox state
    transactionRecurFreqSelect.disabled = !transaction.isRecurring;
    transactionRecurFreqSelect.value = transaction.recurFrequency || '';


     modalStatusEl.textContent = ''; // Clear previous errors
     modalStatusEl.style.display = 'none';
    transactionModal.style.display = 'block';
};

const closeModal = () => {
    transactionModal.style.display = 'none';
    transactionForm.reset();
    transactionIdInput.value = ''; // Ensure ID is cleared
     modalStatusEl.textContent = '';
     modalStatusEl.style.display = 'none';
};

// --- Configuration Handling ---

const loadConfig = () => {
    const savedConfig = loadFromLocalStorage(STORAGE_KEYS.APP_CONFIG);
    if (savedConfig) {
        // Merge saved config with defaults, ensuring structure remains valid
         appConfig = { ...DEFAULT_CONFIG, ...savedConfig };
         // Ensure numeric values are numbers
         appConfig.basePay = parseFloat(appConfig.basePay) || 0;
         appConfig.initialBalance = parseFloat(appConfig.initialBalance) || 0;
          // Ensure nextPayDate is valid or null
         if (appConfig.nextPayDate && !isValid(parseISO(appConfig.nextPayDate))) {
             console.warn("Invalid nextPayDate loaded from storage, resetting.");
             appConfig.nextPayDate = null;
         }

    } else {
         appConfig = { ...DEFAULT_CONFIG }; // Use defaults if nothing is saved
    }

    // Update UI elements with loaded/default config
    initialBalanceInput.value = appConfig.initialBalance;
    payFrequencySelect.value = appConfig.payFrequency;
    // Ensure date input gets 'yyyy-MM-dd' format if date exists
    nextPayDateInput.value = appConfig.nextPayDate ? format(parseISO(appConfig.nextPayDate), appConfig.dateFormat) : '';
    basePayInput.value = appConfig.basePay;
};

const saveConfig = () => {
     const newConfig = {
         initialBalance: parseFloat(initialBalanceInput.value) || 0,
         payFrequency: payFrequencySelect.value,
         // Ensure date is stored in ISO format (yyyy-MM-dd) if selected, otherwise null
         nextPayDate: nextPayDateInput.value ? format(parseISO(nextPayDateInput.value), appConfig.dateFormat) : null,
         basePay: parseFloat(basePayInput.value) || 0,
     };

     // Basic validation
     if (nextPayDateInput.value && !newConfig.nextPayDate) { // Check if input had value but parsing failed
         showStatusMessage(configStatusEl, "Invalid Next Pay Date format. Please use YYYY-MM-DD.", 'error');
         return;
     }
     if (newConfig.basePay < 0) {
          showStatusMessage(configStatusEl, "Base Pay cannot be negative.", 'error');
          return;
      }


    appConfig = { ...appConfig, ...newConfig };
    saveToLocalStorage(STORAGE_KEYS.APP_CONFIG, appConfig);
    showStatusMessage(configStatusEl, 'Configuration saved successfully!', 'success');
    calculateSummary(); // Recalculate summary with new config
};


// --- Event Listeners ---

addTransactionBtn.addEventListener('click', openModal);
closeModalBtn.addEventListener('click', closeModal);
window.addEventListener('click', (event) => {
    // Close modal if clicked outside of it
    if (event.target === transactionModal) {
        closeModal();
    }
});

transactionForm.addEventListener('submit', (e) => {
    e.preventDefault();
    modalStatusEl.textContent = ''; // Clear previous errors
    modalStatusEl.style.display = 'none';

    const dateValue = transactionDateInput.value;
    const parsedDate = parseDate(dateValue); // Use our parsing function

    if (!parsedDate) {
         showStatusMessage(modalStatusEl, 'Invalid Date format. Please use YYYY-MM-DD.');
         return;
    }


    const amountValue = parseFloat(transactionAmountInput.value);
    if (isNaN(amountValue) || amountValue <= 0) {
        showStatusMessage(modalStatusEl, 'Amount must be a positive number.');
        return;
    }
    if (!transactionDescriptionInput.value.trim()) {
         showStatusMessage(modalStatusEl, 'Description cannot be empty.');
         return;
    }
     if (!transactionCategoryInput.value.trim()) {
         showStatusMessage(modalStatusEl, 'Category cannot be empty.');
         return;
     }

     const isRecurring = transactionRecurringCheckbox.checked;
     const recurFrequency = transactionRecurFreqSelect.value;

     if (isRecurring && !recurFrequency) {
         showStatusMessage(modalStatusEl, 'Please select a recurring frequency.');
         return;
     }


    const transactionData = {
        id: transactionIdInput.value || null, // Keep null if new
        date: format(parsedDate, appConfig.dateFormat), // Store consistent format
        description: transactionDescriptionInput.value.trim(),
        category: transactionCategoryInput.value.trim(),
        amount: amountValue,
        type: transactionTypeInput.value,
         isRecurring: isRecurring,
         recurFrequency: isRecurring ? recurFrequency : null,
    };

    try {
        if (transactionData.id) {
            updateTransaction(transactionData);
        } else {
            addTransaction(transactionData);
        }
        closeModal();
    } catch (error) {
        console.error("Error saving transaction:", error);
        showStatusMessage(modalStatusEl, 'Error saving transaction. Please try again.');
    }
});

// Enable/disable recurring frequency dropdown based on checkbox
transactionRecurringCheckbox.addEventListener('change', (e) => {
    transactionRecurFreqSelect.disabled = !e.target.checked;
    if (!e.target.checked) {
        transactionRecurFreqSelect.value = ''; // Clear selection if disabled
    }
});


saveConfigBtn.addEventListener('click', saveConfig);

// Filter month change
filterMonthInput.addEventListener('change', (e) => {
    const [year, month] = e.target.value.split('-');
    if (year && month) {
        // Date constructor uses 0-indexed months, input value is 1-indexed
        currentFilterDate = new Date(parseInt(year), parseInt(month) - 1, 1);
        renderTransactions(); // Re-render transactions for the new month
    }
});


// --- Initialization ---
const init = () => {
    // Load configuration first as it affects currency/date formatting
    loadConfig();

    // Load transactions
    const storedTransactions = loadFromLocalStorage(STORAGE_KEYS.TRANSACTIONS);
    if (Array.isArray(storedTransactions)) {
         // Basic data validation/migration
          transactions = storedTransactions.map(t => ({
             ...t,
             amount: parseFloat(t.amount) || 0, // Ensure amount is numeric
             date: isValid(parseISO(t.date)) ? t.date : format(new Date(), appConfig.dateFormat), // Ensure date is valid ISO string
             // Add defaults for new fields if missing from older storage
              isRecurring: t.isRecurring || false,
              recurFrequency: t.recurFrequency || null,
          }));
    } else {
        transactions = []; // Start fresh if nothing valid in storage
    }

    // Set filter to current month initially
    currentFilterDate = new Date();
    filterMonthInput.value = format(currentFilterDate, 'yyyy-MM'); // Set input value

    // Render everything
    renderTransactions(); // This will also call calculateSummary
};

// --- Global Error Handling ---
window.addEventListener('error', (event) => {
    console.error('Unhandled error:', event.error);
    // Maybe display a generic error message to the user
});
window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
});


// --- Start the application ---
init();

