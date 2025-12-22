import {
    showPage, setActiveMenu, viewDetails, toggleAuthForm,
    updateUIForAuthState
} from './ui.js';
import {
    register, login, logout, currentUser, setCurrentUser
} from './auth.js';
import {
    loadFriends, openAddFriendModal, closeAddFriendModal,
    sendFriendRequest, acceptFriendRequest, rejectFriendRequest,
    filterFriends, removeFriend
} from './friends.js';
import {
    launchGame, closeGame
} from './games.js';
import {
    uploadGame, loadMyGames, deleteGame, loadStoreGames,
    viewGameDetails
} from './store.js';
import { database, ref, get, update } from './firebase-config.js';

console.log('Main module loading...');

// Expose functions to window for HTML event handlers
try {
    window.showPage = showPage;
    window.setActiveMenu = setActiveMenu;
    window.viewDetails = viewDetails;
    window.toggleAuthForm = toggleAuthForm;

    window.register = register;
    window.login = login;
    window.logout = logout;

    window.loadFriends = loadFriends;
    window.openAddFriendModal = openAddFriendModal;
    window.closeAddFriendModal = closeAddFriendModal;
    window.sendFriendRequest = sendFriendRequest;
    window.acceptFriendRequest = acceptFriendRequest;
    window.rejectFriendRequest = rejectFriendRequest;
    window.filterFriends = filterFriends;
    window.removeFriend = removeFriend;

    window.launchGame = launchGame;
    window.closeGame = closeGame;

    window.uploadGame = uploadGame;
    window.deleteGame = deleteGame;
    window.viewGameDetails = viewGameDetails;
    console.log('Global functions exposed successfully');
} catch (e) {
    console.error('Error exposing global functions:', e);
}

// Initialize App
document.addEventListener('DOMContentLoaded', async () => {
    // Check local storage for user
    const user = JSON.parse(localStorage.getItem('user'));

    if (user && user.id) {
        // Init with stored user while fetching fresh data
        setCurrentUser(user);

        try {
            const userRef = ref(database, 'users/' + user.id);
            const snapshot = await get(userRef);

            if (snapshot.exists()) {
                const userData = snapshot.val();
                const updatedUser = {
                    ...userData,
                    id: user.id
                };

                // Update state
                localStorage.setItem('user', JSON.stringify({
                    id: user.id,
                    username: userData.username,
                    credits: userData.credits || 0
                }));
                setCurrentUser(updatedUser);

                // Update Last Login
                await update(ref(database, `users/${user.id}`), {
                    lastLogin: Date.now()
                });

                updateUIForAuthState(true);
                loadFriends();
            } else {
                localStorage.removeItem('user');
                setCurrentUser(null);
                updateUIForAuthState(false);
            }
        } catch (error) {
            console.error('Error syncing user data:', error);
            updateUIForAuthState(true); // fall back to local data logic reuse
            loadFriends();
        }
    } else {
        updateUIForAuthState(false);
        // Mostrar modal de autenticación si no hay usuario
        setTimeout(() => {
            const modal = document.getElementById('authModal');
            if (modal) {
                modal.style.display = 'flex';
            }
        }, 500);
    }

    // Auth Modal Close logic
    const modal = document.getElementById('authModal');
    if (modal) {
        window.onclick = function (event) {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        };
    }

    // Initial UI Setup
    if (window.toggleAuthForm) window.toggleAuthForm('login');
    loadStoreGames();

    // Mobile Menu Logic
    const menuToggle = document.getElementById('mobile-menu-toggle');
    const nav = document.querySelector('nav');
    
    if (menuToggle && nav) {
        menuToggle.addEventListener('click', (e) => {
            e.stopPropagation();
            nav.classList.toggle('active');
        });

        // Close menu when clicking outside
        document.addEventListener('click', (e) => {
            if (nav.classList.contains('active') && !nav.contains(e.target) && e.target !== menuToggle) {
                nav.classList.remove('active');
            }
        });

        // Close menu when clicking a link
        nav.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                nav.classList.remove('active');
            });
        });
    }
});
