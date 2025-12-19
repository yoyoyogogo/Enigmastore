import { database, ref, set, get, update } from "./firebase-config.js";
import { updateUIForAuthState, showError, showAchievement, toggleAuthForm } from "./ui.js";
import { loadFriends } from "./friends.js";
import { loadTrendsPage } from "./store.js";

export let currentUser = null;

// Heartbeat system
let heartbeatInterval = null;

function startHeartbeat() {
    // Actualizar cada 60 segundos (1 minuto)
    heartbeatInterval = setInterval(async () => {
        if (currentUser && currentUser.id) {
            try {
                await update(ref(database, `users/${currentUser.id}`), {
                    lastLogin: Date.now()
                });
            } catch (error) {
                console.error('Error updating heartbeat:', error);
            }
        }
    }, 60000); // 60 segundos
}

function stopHeartbeat() {
    if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
        heartbeatInterval = null;
    }
}

// Register new user
export async function register() {
    const username = document.getElementById('registerName').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    const errorElement = document.getElementById('registerError');

    // Show loading state
    const registerBtn = document.querySelector('#registerForm .btn');
    const originalBtnText = registerBtn.textContent;
    registerBtn.disabled = true;
    registerBtn.textContent = 'Creando cuenta...';

    // Reset error
    errorElement.textContent = '';
    errorElement.style.display = 'none';

    // Validations
    if (!username) {
        showError(errorElement, 'Por favor ingresa un nombre de usuario');
        registerBtn.disabled = false;
        registerBtn.textContent = originalBtnText;
        return;
    }

    if (username.length < 3) {
        showError(errorElement, 'El nombre de usuario debe tener al menos 3 caracteres');
        registerBtn.disabled = false;
        registerBtn.textContent = originalBtnText;
        return;
    }

    if (password.length < 6) {
        showError(errorElement, 'La contraseña debe tener al menos 6 caracteres');
        registerBtn.disabled = false;
        registerBtn.textContent = originalBtnText;
        return;
    }

    if (password !== confirmPassword) {
        showError(errorElement, 'Las contraseñas no coinciden');
        registerBtn.disabled = false;
        registerBtn.textContent = originalBtnText;
        return;
    }

    try {
        // Check if username already exists
        const usersRef = ref(database, 'users');
        const snapshot = await get(usersRef);
        const users = snapshot.val() || {};

        let existingUser = null;
        Object.keys(users).forEach((userId) => {
            if (users[userId] && users[userId].username && users[userId].username.toLowerCase() === username.toLowerCase()) {
                existingUser = users[userId];
            }
        });

        if (existingUser) {
            showError(errorElement, 'Este nombre de usuario ya está en uso');
            registerBtn.disabled = false;
            registerBtn.textContent = originalBtnText;
            return;
        }

        // Create new user
        const userId = Date.now().toString();
        const userData = {
            id: userId,
            username: username,
            password: password, // En producción, deberías hashear esto
            credits: 0,
            createdAt: Date.now(),
            lastLogin: Date.now()
        };

        // Save to database
        await set(ref(database, 'users/' + userId), userData);

        // Set current user con id incluido
        currentUser = {
            ...userData,
            id: userId
        };

        // Save to localStorage
        localStorage.setItem('user', JSON.stringify({
            id: userId,
            username: username,
            credits: 0
        }));

        // Update UI
        updateUIForAuthState(true);
        document.getElementById('authModal').style.display = 'none';

        // Show success message
        showAchievement('¡Bienvenido a AI-ARCADE! Tu cuenta ha sido creada.');

        // Clear form
        document.getElementById('registerName').value = '';
        document.getElementById('registerPassword').value = '';
        document.getElementById('registerConfirmPassword').value = '';

        // Cargar amigos
        loadFriends();

        // Iniciar heartbeat
        startHeartbeat();

        // Actualizar tendencias si estamos en esa página
        const currentPage = document.querySelector('.page:not([style*="display: none"])');
        if (currentPage && currentPage.id === 'trends-page') {
            loadTrendsPage();
        }

    } catch (error) {
        console.error('Registration error:', error);
        showError(errorElement, 'Error al crear la cuenta. Por favor intenta de nuevo.');
    } finally {
        registerBtn.disabled = false;
        registerBtn.textContent = originalBtnText;
    }
}

// Login user
export async function login() {
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorElement = document.getElementById('loginError');

    if (!username || !password) {
        showError(errorElement, 'Por favor completa todos los campos');
        return;
    }

    // Show loading state
    const loginBtn = document.querySelector('#loginForm .btn');
    const loginBtnText = loginBtn.textContent;
    loginBtn.disabled = true;
    loginBtn.textContent = 'Iniciando...';

    try {
        // Get all users
        const usersRef = ref(database, 'users');
        const snapshot = await get(usersRef);
        const users = snapshot.val() || {};

        // Find user by username
        let foundUser = null;
        let foundUserId = null;
        Object.keys(users).forEach((userId) => {
            if (users[userId] && users[userId].username && users[userId].username.toLowerCase() === username.toLowerCase()) {
                foundUser = users[userId];
                foundUserId = userId;
            }
        });

        if (!foundUser) {
            showError(errorElement, 'Usuario o contraseña incorrectos');
            loginBtn.disabled = false;
            loginBtn.textContent = loginBtnText;
            return;
        }

        // Check password
        if (foundUser.password !== password) {
            showError(errorElement, 'Usuario o contraseña incorrectos');
            loginBtn.disabled = false;
            loginBtn.textContent = loginBtnText;
            return;
        }

        // Update last login
        await update(ref(database, 'users/' + foundUserId), {
            lastLogin: Date.now()
        });

        // Set current user con id incluido
        currentUser = {
            ...foundUser,
            id: foundUserId
        };

        // Save to localStorage
        localStorage.setItem('user', JSON.stringify({
            id: foundUserId,
            username: foundUser.username,
            credits: foundUser.credits || 0
        }));

        // Update UI
        updateUIForAuthState(true);
        document.getElementById('authModal').style.display = 'none';

        // Show welcome message
        showAchievement(`¡Bienvenido de nuevo, ${foundUser.username}!`);

        // Clear form
        document.getElementById('loginUsername').value = '';
        document.getElementById('loginPassword').value = '';

        // Cargar amigos
        loadFriends();

        // Iniciar heartbeat
        startHeartbeat();

        // Actualizar tendencias si estamos en esa página
        const currentPage = document.querySelector('.page:not([style*="display: none"])');
        if (currentPage && currentPage.id === 'trends-page') {
            loadTrendsPage();
        }

    } catch (error) {
        console.error('Login error:', error);
        showError(errorElement, 'Error al iniciar sesión. Por favor intenta de nuevo.');
    } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = loginBtnText;
    }
}

// Logout user
export async function logout() {
    // Detener heartbeat
    stopHeartbeat();

    if (currentUser && currentUser.id) {
        // Actualizar lastLogin a 0 para marcar como offline
        try {
            await update(ref(database, `users/${currentUser.id}`), {
                lastLogin: 0
            });
        } catch (error) {
            console.error('Error updating logout status:', error);
        }
    }

    currentUser = null;
    localStorage.removeItem('user');
    updateUIForAuthState(false);
    loadFriends(); // Actualizar lista de amigos
    showAchievement('Has cerrado sesión correctamente');
}

// Function to set currentUser from outside (e.g. main.js on init)
export function setCurrentUser(user) {
    currentUser = user;
    if (user) {
        startHeartbeat();
    }
}

// Detectar cuando el usuario cierra la pestaña o navegador
window.addEventListener('beforeunload', () => {
    if (currentUser && currentUser.id) {
        // Marcar como offline inmediatamente
        try {
            // Usar fetch con keepalive para asegurar que se envíe
            fetch(`https://fortnite-8012b-default-rtdb.firebaseio.com/users/${currentUser.id}/lastLogin.json`, {
                method: 'PUT',
                body: JSON.stringify(0),
                keepalive: true,
                headers: {
                    'Content-Type': 'application/json'
                }
            });
        } catch (error) {
            console.error('Error updating status on close:', error);
        }
    }
});
