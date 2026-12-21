const API_BASE_URL = (window.FLIPPLAY_CONFIG && window.FLIPPLAY_CONFIG.API_BASE_URL)
    ? window.FLIPPLAY_CONFIG.API_BASE_URL.replace(/\/+$/, '')
    : 'http://127.0.0.1:8000/api';

function getToken() {
    return localStorage.getItem('token');
}

function getUserRole() {
    return localStorage.getItem('userRole');
}

function getUserData() {
    try {
        const raw = localStorage.getItem('userData');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

function saveAuthSession(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('userRole', user?.role || 'user');
    localStorage.setItem('userData', JSON.stringify(user || {}));
}

function clearAuthSession() {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userData');
}

function handleExpiredSession() {
    clearAuthSession();
    if (!window.location.pathname.endsWith('login.html')) {
        window.location.href = 'login.html?expired=1';
    }
}

async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
        Accept: 'application/json',
        ...(options.headers || {}),
    };

    if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    const response = await fetch(`${API_BASE_URL}${normalizedEndpoint}`, {
        ...options,
        headers,
    });

    if (response.status === 401) {
        handleExpiredSession();
        throw new Error('Sesi kamu telah berakhir, silakan login kembali.');
    }

    if (!response.ok) {
        const errorBody = await response.json().catch(() => null);
        const error = new Error(errorBody?.message || `Terjadi kesalahan pada server (${response.status})`);
        error.status = response.status;
        error.body = errorBody;
        throw error;
    }

    if (response.status === 204) {
        return null;
    }

    return response.json();
}

async function logoutUser() {
    try {
        if (getToken()) {
            await apiFetch('/auth/logout', { method: 'POST' });
        }
    } catch {
    } finally {
        clearAuthSession();
        window.location.href = 'login.html?logged_out=1';
    }
}

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showFieldErrors(form, errors) {
    if (!form || !errors) return;
    Object.entries(errors).forEach(([field, messages]) => {
        const errorEl = form.querySelector(`#error-${field}`);
        if (errorEl) {
            errorEl.textContent = Array.isArray(messages) ? messages[0] : messages;
            errorEl.classList.remove('hidden');
        }
    });
}

function clearFieldErrors(form) {
    if (!form) return;
    form.querySelectorAll('[id^="error-"]').forEach((el) => {
        el.textContent = '';
        el.classList.add('hidden');
    });
}
