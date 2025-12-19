// Imports cleaned up
import { loadTrendsPage, loadLibraryPage, loadMyGames } from "./store.js";
import { launchGame, gameData } from "./games.js";
import { ref, onValue } from "./firebase-config.js";
import { database } from "./firebase-config.js";

// DOM Elements
const achievement = document.getElementById('achievement-pop');
const overlay = document.getElementById('game-overlay');
const loader = document.getElementById('loading-screen');
const gameContent = document.getElementById('game-actual-content');
const container = document.getElementById('game-container');
const stat = document.getElementById('game-stat');

// Funciones de navegación
export function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(pageId).classList.add('active');
    window.scrollTo(0, 0);
}

// Cambiar menú activo
export function setActiveMenu(menuId) {
    document.querySelectorAll('.menu-item').forEach(item => item.classList.remove('active'));
    document.getElementById(menuId).classList.add('active');

    // Cargar datos según la página
    if (menuId === 'menu-upload') {
        loadMyGames();
    } else if (menuId === 'menu-trends') {
        loadTrendsPage();
    } else if (menuId === 'menu-library') {
        loadLibraryPage();
    }
}

export function viewDetails(gameId) {
    const data = gameData[gameId];
    if (!data) return;

    document.getElementById('det-title').innerText = data.title;
    document.getElementById('det-img').innerText = data.emoji;
    document.getElementById('det-short-desc').innerText = data.short;
    document.getElementById('det-long-desc').innerText = data.long;
    // reset background image if it was set by store details
    document.getElementById('det-img').style.backgroundImage = 'none';

    document.getElementById('det-play-btn').onclick = () => launchGame(data.type);

    showPage('details-page');
}

// Toggle between login and register forms
export function toggleAuthForm(formType) {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const modalTitle = document.querySelector('#authModal h2');

    if (formType === 'register') {
        loginForm.style.display = 'none';
        registerForm.style.display = 'block';
        if (modalTitle) modalTitle.textContent = 'Crear Cuenta';
    } else {
        loginForm.style.display = 'block';
        registerForm.style.display = 'none';
        if (modalTitle) modalTitle.textContent = 'Iniciar Sesión';
    }
}

// Update UI based on auth state
export function updateUIForAuthState(isLoggedIn) {
    const user = isLoggedIn ? JSON.parse(localStorage.getItem('user')) : null;

    if (isLoggedIn && user) {
        // User is logged in
        document.getElementById('userProfileCard').style.display = 'block';
        document.getElementById('loginBtn').style.display = 'none';
        document.getElementById('headerLoginBtn').style.display = 'none';
        document.getElementById('userProfileName').textContent = user.username;
        document.getElementById('userAvatar').textContent = user.username.charAt(0).toUpperCase();
        document.getElementById('userCredits').style.display = 'block';
        document.getElementById('userCredits').innerHTML = `💎 <b>${user.credits || 0}</b> Créditos`;

        // Actualizar estado del usuario
        updateUserStatus(user.id);
    } else {
        // User is logged out
        document.getElementById('userProfileCard').style.display = 'none';
        document.getElementById('loginBtn').style.display = 'block';
        document.getElementById('headerLoginBtn').style.display = 'block';
        document.getElementById('userCredits').style.display = 'none';

        // Clear any existing auth state
        localStorage.removeItem('user');
    }
}

// Actualizar estado del usuario en su perfil
async function updateUserStatus(userId) {
    if (!userId) return;

    try {
        const userDataRef = ref(database, `users/${userId}`);
        onValue(userDataRef, (snapshot) => {
            const userData = snapshot.val();
            const currentGame = userData?.currentGame;
            const statusElement = document.getElementById('userStatus');

            if (statusElement) {
                if (currentGame) {
                    statusElement.textContent = `Jugando a ${currentGame}`;
                    statusElement.style.color = 'var(--accent-2)';
                } else {
                    statusElement.textContent = 'Conectado';
                    statusElement.style.color = 'var(--accent)';
                }
            }
        });
    } catch (error) {
        console.error('Error updating user status:', error);
    }
}

// Show error message
export function showError(element, message) {
    if (!element) return;
    element.textContent = message;
    element.style.display = 'block';
    setTimeout(() => {
        element.style.display = 'none';
    }, 5000);
}

export function showAchievement(text) {
    if (!achievement) return;
    achievement.innerText = text;
    achievement.style.display = 'block';
    setTimeout(() => { achievement.style.display = 'none'; }, 3000);
}

export { overlay, loader, gameContent, container, stat };
