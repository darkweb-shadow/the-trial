// 1. Built-in App Registry
const ALL_APPS = [
    { id: 'search', name: 'Shadow Search', emoji: '🔍', url: 'index.html', desc: 'Private search hub', core: true },
    { id: 'store', name: 'App Store', emoji: '🛍️', url: 'store.html', desc: 'Install & manage apps', core: true },
    { id: 'sheets', name: 'Shadow Sheets', emoji: '📊', url: 'sheets.html', desc: 'Spreadsheet & formulas', core: false },
    { id: 'docs', name: 'Shadow Docs', emoji: '📝', url: 'docs.html', desc: 'Private document editor', core: false },
    { id: 'radar', name: 'Visitor Radar', emoji: '📡', url: 'radar.html', desc: 'Visitor & device monitor', core: false }
];

// 2. Pure JS Hash Function (Works on HTTP, HTTPS, and Local Files!)
function simpleHash(str) {
    let hash = 5381;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i);
    }
    return 'sh_' + (hash >>> 0).toString(16);
}

// 3. Shadow ID Account System
function getUsers() {
    try { return JSON.parse(localStorage.getItem('shadow_users') || '{}'); }
    catch { return {}; }
}

function getCurrentUser() {
    const username = localStorage.getItem('shadow_active_user');
    if (!username) return null;
    return getUsers()[username] || null;
}

function registerShadowAccount(username, password) {
    username = username.trim().toLowerCase();
    if (!username || !password) return { ok: false, msg: 'Username & password required!' };
    const users = getUsers();
    if (users[username]) return { ok: false, msg: 'Username already exists!' };

    users[username] = {
        username: username,
        email: `${username}@shadow.os`,
        passHash: simpleHash(password),
        installedApps: ['search', 'store', 'sheets', 'docs', 'radar']
    };
    localStorage.setItem('shadow_users', JSON.stringify(users));
    localStorage.setItem('shadow_active_user', username);
    return { ok: true };
}

function loginShadowAccount(username, password) {
    username = username.trim().toLowerCase();
    const users = getUsers();
    const user = users[username];
    if (!user) return { ok: false, msg: 'Account not found! Click Create Account.' };
    if (user.passHash !== simpleHash(password)) return { ok: false, msg: 'Incorrect password!' };

    localStorage.setItem('shadow_active_user', username);
    return { ok: true };
}

function logoutShadowAccount() {
    localStorage.removeItem('shadow_active_user');
    location.reload();
}

// 4. Auto-Inject Login Modal into Every Page
function injectAuthModal() {
    if (document.getElementById('auth-modal')) return;
    const modalHTML = `
    <div id="auth-modal" class="modal">
        <div class="modal-box">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                <h3>Shadow ID Account</h3>
                <button class="danger-btn" style="padding:4px 10px;" onclick="closeAuthModal()">✕</button>
            </div>
            <p style="font-size:13px; color:#a1a1aa; margin-bottom:12px;">Sign in or create your Shadow OS account.</p>
            <input type="text" id="auth-user" placeholder="Enter Username (e.g. akash)">
            <input type="password" id="auth-pass" placeholder="Enter Password">
            <p id="auth-msg" style="font-size:12px; color:#f87171; min-height:16px; margin-top:4px;"></p>
            <div style="display:flex; gap:10px; margin-top:12px;">
                <button class="primary-btn" style="flex:1;" onclick="submitLogin()">Sign In</button>
                <button class="primary-btn" style="flex:1; background:#2563eb;" onclick="submitRegister()">Create Account</button>
            </div>
        </div>
    </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
}

function openAuthModal() {
    injectAuthModal();
    document.getElementById('auth-modal').classList.add('active');
}

function closeAuthModal() {
    const m = document.getElementById('auth-modal');
    if (m) m.classList.remove('active');
}

function submitRegister() {
    const u = document.getElementById('auth-user').value;
    const p = document.getElementById('auth-pass').value;
    const res = registerShadowAccount(u, p);
    if (res.ok) location.reload();
    else document.getElementById('auth-msg').innerText = res.msg;
}

function submitLogin() {
    const u = document.getElementById('auth-user').value;
    const p = document.getElementById('auth-pass').value;
    const res = loginShadowAccount(u, p);
    if (res.ok) location.reload();
    else document.getElementById('auth-msg').innerText = res.msg;
}

// 5. App Store Install / Uninstall
function toggleAppInstall(appId) {
    const user = getCurrentUser();
    if (!user) {
        openAuthModal();
        document.getElementById('auth-msg').innerText = 'Sign in or create an account first to manage apps!';
        return;
    }
    const users = getUsers();
    const idx = user.installedApps.indexOf(appId);
    if (idx > -1) user.installedApps.splice(idx, 1);
    else user.installedApps.push(appId);

    users[user.username] = user;
    localStorage.setItem('shadow_users', JSON.stringify(users));
    renderLauncher();
}

// 6. Header & 9-Dots Launcher Renderer
function renderLauncher() {
    const grid = document.getElementById('launcher-grid');
    const authArea = document.getElementById('auth-area');
    const user = getCurrentUser();

    if (authArea) {
        if (user) {
            authArea.innerHTML = `
                <span style="font-size:13px; color:#c084fc; font-weight:600;">👤 ${user.email}</span>
                <button class="danger-btn" onclick="logoutShadowAccount()">Logout</button>
            `;
        } else {
            authArea.innerHTML = `<button class="primary-btn" onclick="openAuthModal()">Sign In</button>`;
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
    const menu = document.getElementById('launcher-menu');
    if (menu) menu.classList.toggle('active');
}

// Close 9-dots menu when clicking outside
document.addEventListener('click', (e) => {
    const menu = document.getElementById('launcher-menu');
    const btn = e.target.closest('.icon-btn');
    if (menu && !menu.contains(e.target) && !btn) {
        menu.classList.remove('active');
    }
});

// 7. Visitor Radar Logger
function logVisitor() {
    try {
        const logs = JSON.parse(localStorage.getItem('shadow_visitor_logs') || '[]');
        logs.unshift({
            page: window.location.pathname.split('/').pop() || 'index.html',
            time: new Date().toLocaleString(),
            platform: navigator.platform || 'Linux/Desktop',
            screen: `${window.screen.width}x${window.screen.height}`,
            userAgent: navigator.userAgent.slice(0, 60) + '...'
        });
        localStorage.setItem('shadow_visitor_logs', JSON.stringify(logs.slice(0, 100)));
    } catch {}
}

window.addEventListener('DOMContentLoaded', () => {
    injectAuthModal();
    renderLauncher();
    logVisitor();
});
