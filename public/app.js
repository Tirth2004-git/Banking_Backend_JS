// API Endpoint Config
const API_BASE = window.location.origin + '/api';

// Application State
let state = {
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user')) || null,
    accounts: []
};

// DOM Elements
const toastContainer = document.getElementById('toast-container');
const navRight = document.getElementById('nav-right');
const heroSection = document.getElementById('hero-section');
const authSection = document.getElementById('auth-section');
const loginCard = document.getElementById('login-card');
const registerCard = document.getElementById('register-card');
const dashboardSection = document.getElementById('dashboard-section');
const userDisplayName = document.getElementById('user-display-name');
const accountsContainer = document.getElementById('accounts-container');
const selectDepositAccount = document.getElementById('deposit-account');
const selectTransferFrom = document.getElementById('transfer-from');
const inputTransferTo = document.getElementById('transfer-to');
const inputTransferIdempotency = document.getElementById('transfer-idempotency');
const createAccountBox = document.getElementById('create-account-box');

// Initialize App
window.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
    updateAuthUI();
    generateIdempotencyKey();
    
    if (state.token) {
        fetchAccounts();
    }
});

// Event Listeners Configuration
function setupEventListeners() {
    // Nav Login/Register triggers
    document.getElementById('btn-login-toggle').addEventListener('click', () => showAuthView('login'));
    document.getElementById('btn-register-toggle').addEventListener('click', () => showAuthView('register'));
    
    // Auth Forms
    document.getElementById('form-login').addEventListener('submit', handleLogin);
    document.getElementById('form-register').addEventListener('submit', handleRegister);
    
    // Dashboard actions
    document.getElementById('btn-create-account-trigger').addEventListener('click', () => {
        togglePanel('create-account-box', true);
    });
    
    document.getElementById('form-create-account').addEventListener('submit', handleCreateAccount);
    document.getElementById('form-deposit').addEventListener('submit', handleDeposit);
    document.getElementById('form-transfer').addEventListener('submit', handleTransfer);
    
    // Idempotency key utility
    document.getElementById('btn-generate-idempotency').addEventListener('click', generateIdempotencyKey);
}

// Generate secure idempotency key
function generateIdempotencyKey() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let key = 'tx-key-';
    for (let i = 0; i < 16; i++) {
        key += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    inputTransferIdempotency.value = key;
}

// TOAST NOTIFICATIONS
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-circle-check';
    if (type === 'error') iconClass = 'fa-circle-xmark';
    if (type === 'warning') iconClass = 'fa-circle-exclamation';
    
    toast.innerHTML = `
        <i class="fa-solid ${iconClass}"></i>
        <div class="toast-message">${message}</div>
    `;
    
    toastContainer.appendChild(toast);
    
    // Remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'fadeIn 0.3s reverse';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// VIEW CONTROLS
function showAuthView(view) {
    heroSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    
    if (view === 'login') {
        loginCard.classList.remove('hidden');
        registerCard.classList.add('hidden');
    } else {
        loginCard.classList.add('hidden');
        registerCard.classList.remove('hidden');
    }
}

function togglePanel(id, show) {
    const el = document.getElementById(id);
    if (show) {
        el.classList.remove('hidden');
        el.scrollIntoView({ behavior: 'smooth' });
    } else {
        el.classList.add('hidden');
    }
}

// AUTHENTICATION UI UPDATES
function updateAuthUI() {
    if (state.token && state.user) {
        // Logged In
        navRight.innerHTML = `
            <div class="user-profile-nav">
                <i class="fa-solid fa-user-shield"></i>
                <span>${state.user.name}</span>
            </div>
            <button id="btn-logout" class="btn btn-secondary"><i class="fa-solid fa-right-from-bracket"></i> Sign Out</button>
        `;
        document.getElementById('btn-logout').addEventListener('click', handleLogout);
        
        userDisplayName.innerText = state.user.name;
        
        heroSection.classList.add('hidden');
        authSection.classList.add('hidden');
        dashboardSection.classList.remove('hidden');
    } else {
        // Logged Out
        navRight.innerHTML = `
            <button id="btn-login-toggle" class="btn btn-secondary">Login</button>
            <button id="btn-register-toggle" class="btn btn-primary">Register</button>
        `;
        document.getElementById('btn-login-toggle').addEventListener('click', () => showAuthView('login'));
        document.getElementById('btn-register-toggle').addEventListener('click', () => showAuthView('register'));
        
        heroSection.classList.remove('hidden');
        authSection.classList.add('hidden');
        dashboardSection.classList.add('hidden');
    }
}

// FETCH HEADERS HELPER
function getAuthHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
    };
}

// AUTH HANDLERS
async function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;

    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });
        const data = await res.json();
        
        if (data.success) {
            saveSession(data.token, data.user);
            showToast('Registration successful! Welcome onboard.');
            fetchAccounts();
        } else {
            showToast(data.message || 'Registration failed.', 'error');
        }
    } catch (err) {
        showToast('Server connection failed.', 'error');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    try {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        
        if (data.success) {
            saveSession(data.token, data.user);
            showToast('Logged in successfully!');
            fetchAccounts();
        } else {
            showToast(data.message || 'Invalid credentials.', 'error');
        }
    } catch (err) {
        showToast('Server connection failed.', 'error');
    }
}

function handleLogout() {
    state.token = null;
    state.user = null;
    state.accounts = [];
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    updateAuthUI();
    showToast('Signed out successfully.');
}

function saveSession(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    updateAuthUI();
}

// ACCOUNT API HANDLERS
async function fetchAccounts() {
    try {
        const res = await fetch(`${API_BASE}/account`, {
            method: 'GET',
            headers: getAuthHeaders()
        });
        const data = await res.json();
        
        if (data.success) {
            state.accounts = data.accounts;
            renderAccounts();
            populateDropdowns();
        }
    } catch (err) {
        console.error('Error fetching accounts:', err);
    }
}

async function handleCreateAccount(e) {
    e.preventDefault();
    const currency = document.getElementById('account-currency').value;
    const initialBalance = document.getElementById('account-initial-balance').value;

    try {
        const res = await fetch(`${API_BASE}/account`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ currency, initialBalance })
        });
        const data = await res.json();
        
        if (data.success) {
            showToast('Account node created successfully.');
            togglePanel('create-account-box', false);
            document.getElementById('form-create-account').reset();
            fetchAccounts();
        } else {
            showToast(data.message || 'Failed to create account node.', 'error');
        }
    } catch (err) {
        showToast('Server communication error.', 'error');
    }
}

async function handleDeposit(e) {
    e.preventDefault();
    const accountId = selectDepositAccount.value;
    const amount = document.getElementById('deposit-amount').value;

    if (!accountId) {
        showToast('Please select a destination account.', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/account/deposit`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ accountId, amount })
        });
        const data = await res.json();
        
        if (data.success) {
            showToast(`Successfully deposited funds! Current balance: ${data.balance}`);
            document.getElementById('form-deposit').reset();
            fetchAccounts();
        } else {
            showToast(data.message || 'Deposit failed.', 'error');
        }
    } catch (err) {
        showToast('Server communication error.', 'error');
    }
}

async function handleTransfer(e) {
    e.preventDefault();
    const fromAccount = selectTransferFrom.value;
    const toAccount = inputTransferTo.value.trim();
    const amount = document.getElementById('transfer-amount').value;
    const idempotencyKey = inputTransferIdempotency.value.trim();

    if (!fromAccount) {
        showToast('Please select a source account.', 'warning');
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/transaction`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ fromAccount, toAccount, amount, idempotencyKey })
        });
        const data = await res.json();
        
        if (data.success) {
            if (data.message === "transaction already processed") {
                showToast('Key Triggered: Transaction was already processed (Idempotency Safe).', 'warning');
            } else {
                showToast('Node Transfer completed successfully!');
                generateIdempotencyKey(); // Generate new key for next transaction
            }
            document.getElementById('form-transfer').reset();
            inputTransferTo.value = '';
            document.getElementById('transfer-amount').value = '';
            generateIdempotencyKey();
            fetchAccounts();
        } else {
            showToast(data.message || 'Transfer failed.', 'error');
        }
    } catch (err) {
        showToast('Server communication error.', 'error');
    }
}

// RENDERING LOGIC
function renderAccounts() {
    if (state.accounts.length === 0) {
        accountsContainer.innerHTML = `
            <div class="glass-card account-card text-center" style="padding: 40px 20px;">
                <p style="color: var(--text-muted); margin-bottom: 15px;">No account nodes established.</p>
                <button onclick="togglePanel('create-account-box', true)" class="btn btn-secondary">Establish First Node</button>
            </div>
        `;
        return;
    }

    accountsContainer.innerHTML = state.accounts.map(acc => {
        const badgeClass = acc.status === 'ACTIVE' ? 'badge-success' : (acc.status === 'FROZEN' ? 'badge-warning' : 'badge-danger');
        const currencyClass = acc.currency.toLowerCase() + '-val';
        
        return `
            <div class="glass-card account-card ${acc.status.toLowerCase()}-card">
                <div class="account-card-header">
                    <div>
                        <span class="currency-label">${acc.currency} Wallet</span>
                        <div class="account-node-id" title="Click to copy Account ID" onclick="copyToClipboard('${acc._id}')">
                            <i class="fa-regular fa-copy"></i> ${acc._id}
                        </div>
                    </div>
                    <span class="badge ${badgeClass}">${acc.status}</span>
                </div>
                <div class="account-balance-section">
                    <div>
                        <div class="balance-title">Derived Balance</div>
                        <div class="balance-val ${currencyClass}">${acc.balance.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</div>
                    </div>
                    <i class="fa-solid fa-database" style="opacity: 0.15; font-size: 32px;"></i>
                </div>
            </div>
        `;
    }).join('');
}

function populateDropdowns() {
    const activeAccounts = state.accounts.filter(acc => acc.status === 'ACTIVE');
    
    // Deposit Select Options
    selectDepositAccount.innerHTML = `
        <option value="" disabled selected>Select destination account node...</option>
        ${activeAccounts.map(acc => `<option value="${acc._id}">${acc.currency} Node (${acc._id.substring(0,8)}... - Balance: ${acc.balance})</option>`).join('')}
    `;
    
    // Transfer Select Options
    selectTransferFrom.innerHTML = `
        <option value="" disabled selected>Select source account...</option>
        ${activeAccounts.map(acc => `<option value="${acc._id}">${acc.currency} Node (${acc._id.substring(0,8)}... - Balance: ${acc.balance})</option>`).join('')}
    `;
}

// HELPERS
window.copyToClipboard = function(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('Account ID copied to clipboard!');
    }).catch(err => {
        showToast('Failed to copy text.', 'error');
    });
}
