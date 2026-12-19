// 1. Default App Store Registry (100% Built-in Apps)
const ALL_APPS = [
    { id: 'search', name: 'Shadow Search', emoji: '🔍', url: 'index.html', desc: 'Private zero-trace search hub', core: true },
    { id: 'store', name: 'App Store', emoji: '🛍️', url: 'store.html', desc: 'Install & manage Shadow OS apps', core: true },
    { id: 'sheets', name: 'Shadow Sheets', emoji: '📊', url: 'sheets.html', desc: 'Spreadsheet & formula calculator', core: false },
    { id: 'docs', name: 'Shadow Docs', emoji: '📝', url: 'docs.html', desc: 'Secure offline-first document editor', core: false },
    { id: 'radar', name: 'Visitor Radar', emoji: '📡', url: 'radar.html', desc: 'Self-hosted visitor & device monitor', core: false }
];

// 2. Password Hashing using Native Browser Web Crypto API
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// 3. Shadow ID Account Management
function getUsers() {
    return JSON.parse(localStorage.getItem('shadow_users') || '{}');
}

function getCurrentUser() {
    const username = localStorage.getItem('shadow_active_user');
    if (!username) return null;
    const users = getUsers();
    return users[username] || null;
}

async function registerShadowAccount(username, password) {
    username = username.trim().toLowerCase();
    if (!username || !password) return { ok: false, msg: 'Username & password required' };
    const users = getUsers();
    if (users[username]) return { ok: false, msg: 'Shadow ID already exists!' };

    const passHash = await hashPassword(password);
    users[username] = {
        username: username,
        email: `${username}@shadow.os`,
        passHash: passHash,
        installedApps: ['search', 'store', 'sheets', 'docs', 'radar'],
        createdAt: new Date().toLocaleDateString()
    };
    localStorage.setItem('shadow_users', JSON.stringify(users));
    localStorage.setItem('shadow_active_user', username);
    return { ok: true };
}

async function loginShadowAccount(username, password) {
    username = username.trim().toLowerCase();
    const users = getUsers();
    const user = users[username];
    if (!user) return { ok: false, msg: 'Shadow ID not found!' };

    const passHash = await hashPassword(password);
    if (user.passHash !== passHash) return { ok: false, msg: 'Wrong password!' };

    localStorage.setItem('shadow_active_user', username);
    return { ok: true };
}

function logoutShadowAccount() {
    localStorage.removeItem('shadow_active_user');
    location.reload();
}

// 4. App Store Install / Uninstall Logic
function toggleAppInstall(appId) {
    const user = getCurrentUser();
    if (!user) {
        alert('Please Sign In to Shadow ID first!');
        return;
    }
    const users = getUsers();
    const idx = user.installedApps.indexOf(appId);
    if (idx > -1) {
        user.installedApps.splice(idx, 1);
    } else {
        user.installedApps.push(appId);
    }
    users[user.username] = user;
    localStorage.setItem('shadow_users', JSON.stringify(users));
    renderLauncher();
}

// 5. Render Top Header & 9-Dots Launcher
function renderLauncher() {
    const grid = document.getElementById('launcher-grid');
    const authArea = document.getElementById('auth-area');
    const user = getCurrentUser();

    if (authArea) {
        if (user) {
            authArea.innerHTML = `
                <span style="font-size:13px; color:#a855f7; font-weight:600;">👤 ${user.email}</span>
                <button class="danger-btn" onclick="logoutShadowAccount()">Logout</button>
            `;
        } else {
            authArea.innerHTML = `<button class="primary-btn" onclick="openAuthModal()">Sign In / Create ID</button>`;
        }
    }

    if (grid) {
        const activeIds = user ? user.installedApps : ['search', 'store', 'sheets', 'docs', 'radar'];
        const visibleApps = ALL_APPS.filter(app => activeIds.includes(app.id));
        grid.innerHTML = visibleApps.map(app => `
            <a href="${app.url}" class="app-tile">
                <span class="emoji">${app.emoji}</span>
                <span>${app.name}</span>
            </a>
        `).join('');
    }
}

function toggleLauncherMenu() {
    document.getElementById('launcher-menu').classList.toggle('active');
}

// 6. Self-Hosted Visitor Radar Logger (No Third-Party Tracker)
function logVisitor() {
    const logs = JSON.parse(localStorage.getItem('shadow_visitor_logs') || '[]');
    logs.unshift({
        page: window.location.pathname.split('/').pop() || 'index.html',
        time: new Date().toLocaleString(),
        platform: navigator.platform || 'Unknown OS',
        screen: `${window.screen.width}x${window.screen.height}`,
        language: navigator.language || 'en',
        userAgent: navigator.userAgent.slice(0, 65) + '...'
    });
    localStorage.setItem('shadow_visitor_logs', JSON.stringify(logs.slice(0, 100)));
}

window.addEventListener('DOMContentLoaded', () => {
    renderLauncher();
    logVisitor();
});
