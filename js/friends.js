import { database, ref, set, get, update, onValue } from "./firebase-config.js";
import { currentUser } from "./auth.js";
import { showAchievement, showError } from "./ui.js";

// Variables para listeners en tiempo real
let friendsListener = null;
let requestsListener = null;
let onlineCount = 0;

// Abrir/cerrar modal de agregar amigo
export function openAddFriendModal() {
    if (!currentUser) {
        showAchievement('Debes iniciar sesión para agregar amigos');
        return;
    }
    document.getElementById('addFriendModal').style.display = 'flex';
}

export function closeAddFriendModal() {
    document.getElementById('addFriendModal').style.display = 'none';
    document.getElementById('friendUsername').value = '';
    document.getElementById('addFriendError').style.display = 'none';
}

// Enviar solicitud de amistad
export async function sendFriendRequest() {
    const friendUsername = document.getElementById('friendUsername').value.trim();
    const errorElement = document.getElementById('addFriendError');

    if (!friendUsername) {
        showError(errorElement, 'Por favor ingresa un nombre de usuario');
        return;
    }

    if (!currentUser) {
        showError(errorElement, 'Debes iniciar sesión');
        return;
    }

    try {
        // Buscar el usuario
        const usersRef = ref(database, 'users');
        const snapshot = await get(usersRef);
        const users = snapshot.val() || {};

        let friendId = null;
        Object.keys(users).forEach((userId) => {
            if (users[userId].username.toLowerCase() === friendUsername.toLowerCase()) {
                friendId = userId;
            }
        });

        if (!friendId) {
            showError(errorElement, 'Usuario no encontrado');
            return;
        }

        if (friendId === currentUser.id) {
            showError(errorElement, 'No puedes agregarte a ti mismo');
            return;
        }

        // Verificar si ya son amigos
        const friendsRef = ref(database, `users/${currentUser.id}/friends/${friendId}`);
        const friendCheck = await get(friendsRef);

        if (friendCheck.exists()) {
            showError(errorElement, 'Ya son amigos');
            return;
        }

        // Verificar si ya hay una solicitud pendiente
        const requestRef = ref(database, `users/${friendId}/friendRequests/${currentUser.id}`);
        const requestCheck = await get(requestRef);

        if (requestCheck.exists()) {
            showError(errorElement, 'Ya enviaste una solicitud a este usuario');
            return;
        }

        // Enviar solicitud
        await set(requestRef, {
            from: currentUser.id,
            username: currentUser.username,
            timestamp: Date.now()
        });

        showAchievement(`Solicitud enviada a ${friendUsername}`);
        closeAddFriendModal();

    } catch (error) {
        console.error('Error sending friend request:', error);
        showError(errorElement, 'Error al enviar solicitud');
    }
}

// Aceptar solicitud de amistad
export async function acceptFriendRequest(friendId, friendUsername) {
    try {
        const updates = {};

        // Agregar amigo a ambos usuarios
        updates[`users/${currentUser.id}/friends/${friendId}`] = {
            username: friendUsername,
            since: Date.now()
        };

        updates[`users/${friendId}/friends/${currentUser.id}`] = {
            username: currentUser.username,
            since: Date.now()
        };

        // Eliminar solicitud
        updates[`users/${currentUser.id}/friendRequests/${friendId}`] = null;

        await update(ref(database), updates);

        showAchievement(`Ahora eres amigo de ${friendUsername}`);
        // loadFriends() ya no es necesario - se actualiza automáticamente

    } catch (error) {
        console.error('Error accepting friend request:', error);
        showAchievement('Error al aceptar solicitud');
    }
}

// Rechazar solicitud de amistad
export async function rejectFriendRequest(friendId) {
    try {
        const requestRef = ref(database, `users/${currentUser.id}/friendRequests/${friendId}`);
        await set(requestRef, null);

        showAchievement('Solicitud rechazada');
        // loadFriends() ya no es necesario - se actualiza automáticamente

    } catch (error) {
        console.error('Error rejecting friend request:', error);
    }
}

// Filtrar amigos por búsqueda
export function filterFriends(searchTerm) {
    const friends = document.querySelectorAll('.friend');
    const term = searchTerm.toLowerCase();

    friends.forEach(friend => {
        const username = friend.querySelector('span').textContent.toLowerCase();
        if (username.includes(term)) {
            friend.style.display = 'flex';
        } else {
            friend.style.display = 'none';
        }
    });
}

// Eliminar amigo
export async function removeFriend(friendId, friendUsername) {
    if (!confirm(`¿Seguro que quieres eliminar a ${friendUsername} de tus amigos?`)) {
        return;
    }

    try {
        const updates = {};
        updates[`users/${currentUser.id}/friends/${friendId}`] = null;
        updates[`users/${friendId}/friends/${currentUser.id}`] = null;

        await update(ref(database), updates);
        showAchievement(`${friendUsername} eliminado de tus amigos`);
    } catch (error) {
        console.error('Error removing friend:', error);
        showAchievement('Error al eliminar amigo');
    }
}

// Actualizar contador de amigos en línea
function updateOnlineCount() {
    // Contar directamente desde el DOM
    const allFriends = document.querySelectorAll('.friend');
    let count = 0;
    allFriends.forEach(f => {
        const dot = f.querySelector('.status');
        if (dot && (
            dot.style.background.includes('136') ||
            dot.style.background.includes('rgb(0, 255, 136)') ||
            dot.style.background.includes('var(--accent)')
        )) {
            count++;
        }
    });
    onlineCount = count;
    document.getElementById('friends-online-count').textContent = `${count} en línea`;
}

// Reordenar lista de amigos
function sortFriendsList() {
    const friendsContainer = document.getElementById('friends-container');
    const friendElements = Array.from(friendsContainer.querySelectorAll('.friend'));

    if (friendElements.length === 0) return;

    // Ordenar: conectados primero
    friendElements.sort((a, b) => {
        const aDot = a.querySelector('.status');
        const bDot = b.querySelector('.status');

        // Detectar si está online por el color del punto
        const aOnline = aDot && (
            aDot.style.background.includes('136') ||
            aDot.style.background.includes('rgb(0, 255, 136)') ||
            aDot.style.background.includes('var(--accent)')
        );
        const bOnline = bDot && (
            bDot.style.background.includes('136') ||
            bDot.style.background.includes('rgb(0, 255, 136)') ||
            bDot.style.background.includes('var(--accent)')
        );

        // Actualizar data-online
        a.setAttribute('data-online', aOnline);
        b.setAttribute('data-online', bOnline);

        if (aOnline && !bOnline) return -1;
        if (!aOnline && bOnline) return 1;

        // Si ambos tienen el mismo estado, ordenar alfabéticamente
        const aName = a.querySelector('.friend-name').textContent;
        const bName = b.querySelector('.friend-name').textContent;
        return aName.localeCompare(bName);
    });

    // Limpiar y reordenar en el DOM
    friendsContainer.innerHTML = '';
    friendElements.forEach(el => friendsContainer.appendChild(el));
}

// Cargar amigos y solicitudes en tiempo real
export function loadFriends() {
    if (!currentUser) {
        document.getElementById('friends-container').innerHTML = '<p style=\"font-size: 0.8rem; color: var(--text-dim); text-align: center; padding: 10px;\">Inicia sesión para ver amigos</p>';
        document.getElementById('friends-online-count').textContent = '0 en línea';
        // Limpiar listeners si existen
        if (friendsListener) friendsListener();
        if (requestsListener) requestsListener();
        return;
    }

    try {
        // Escuchar solicitudes de amistad en tiempo real
        const requestsRef = ref(database, `users/${currentUser.id}/friendRequests`);
        requestsListener = onValue(requestsRef, (snapshot) => {
            const requests = snapshot.val() || {};
            const requestsContainer = document.getElementById('friend-requests-container');

            if (Object.keys(requests).length > 0) {
                let requestsHTML = '<div class=\"friend-requests\"><p style=\"font-size: 0.7rem; color: var(--accent-2); margin-bottom: 8px; font-weight: bold;\">📬 SOLICITUDES PENDIENTES</p>';

                Object.keys(requests).forEach((friendId) => {
                    const request = requests[friendId];
                    requestsHTML += `
                        <div class=\"friend-request-item\">
                            <span style=\"font-size: 0.85rem;\">👤 ${request.username}</span>
                            <div class=\"friend-request-btns\">
                                <button class=\"accept-btn\" onclick=\"acceptFriendRequest('${friendId}', '${request.username}')\">✓</button>
                                <button class=\"reject-btn\" onclick=\"rejectFriendRequest('${friendId}')\">✗</button>
                            </div>
                        </div>
                    `;
                });

                requestsHTML += '</div>';
                requestsContainer.innerHTML = requestsHTML;
            } else {
                requestsContainer.innerHTML = '';
            }
        });

        // Escuchar lista de amigos en tiempo real
        const friendsRef = ref(database, `users/${currentUser.id}/friends`);
        friendsListener = onValue(friendsRef, async (snapshot) => {
            const friends = snapshot.val() || {};
            const friendsContainer = document.getElementById('friends-container');
            onlineCount = 0;

            if (Object.keys(friends).length > 0) {
                // Crear array de amigos con su estado
                const friendsArray = [];

                // Obtener estado de cada amigo
                for (const friendId of Object.keys(friends)) {
                    const friend = friends[friendId];

                    // Verificar estado inicial
                    const friendDataSnapshot = await get(ref(database, `users/${friendId}`));
                    const friendData = friendDataSnapshot.val();
                    const lastLogin = friendData?.lastLogin;
                    const currentGame = friendData?.currentGame || null;

                    const isOnline = lastLogin && lastLogin !== 0 && (Date.now() - lastLogin < 300000);
                    const statusColor = isOnline ? 'var(--accent)' : 'gray';

                    if (isOnline) onlineCount++;

                    // Determinar el texto de estado
                    let statusDisplay = '';
                    if (currentGame && isOnline) {
                        statusDisplay = `Jugando a ${currentGame}`;
                    } else if (isOnline) {
                        statusDisplay = 'Conectado';
                    } else {
                        statusDisplay = 'Desconectado';
                    }

                    friendsArray.push({
                        id: friendId,
                        username: friend.username,
                        isOnline: isOnline,
                        statusColor: statusColor,
                        statusDisplay: statusDisplay
                    });

                    // Escuchar cambios en el estado del amigo
                    const friendDataRef = ref(database, `users/${friendId}`);
                    onValue(friendDataRef, (friendSnapshot) => {
                        const updatedFriendData = friendSnapshot.val();
                        if (!updatedFriendData) return;

                        const updatedLastLogin = updatedFriendData.lastLogin || 0;
                        const updatedCurrentGame = updatedFriendData.currentGame || null;

                        // Calcular si está online (última actividad en los últimos 5 minutos)
                        const now = Date.now();
                        const timeDiff = now - updatedLastLogin;
                        const updatedIsOnline = updatedLastLogin !== 0 && timeDiff < 300000; // 5 minutos
                        const updatedStatusColor = updatedIsOnline ? 'var(--accent)' : 'gray';

                        // Determinar el texto de estado
                        let updatedStatusDisplay = '';
                        if (updatedCurrentGame && updatedIsOnline) {
                            updatedStatusDisplay = `Jugando a ${updatedCurrentGame}`;
                        } else if (updatedIsOnline) {
                            updatedStatusDisplay = 'Conectado';
                        } else {
                            updatedStatusDisplay = 'Desconectado';
                        }

                        // Actualizar el estado y reordenar
                        const friendElement = document.querySelector(`[data-friend-id="${friendId}"]`);
                        if (friendElement) {
                            const statusDot = friendElement.querySelector('.status');

                            // Determinar si estaba online antes
                            const wasOnline = statusDot && (
                                statusDot.style.background.includes('136') ||
                                statusDot.style.background.includes('rgb(0, 255, 136)') ||
                                statusDot.style.background === 'var(--accent)'
                            );

                            // Actualizar el punto de estado
                            if (statusDot) {
                                statusDot.style.background = updatedStatusColor;
                            }
                            friendElement.title = updatedStatusDisplay;
                            friendElement.setAttribute('data-online', updatedIsOnline);

                            // Si cambió el estado online/offline, reordenar
                            if (wasOnline !== updatedIsOnline) {
                                console.log(`Estado cambió para ${friend.username}: ${wasOnline} -> ${updatedIsOnline}`);
                                sortFriendsList();
                            }

                            // Recalcular contador
                            const allFriends = document.querySelectorAll('.friend');
                            onlineCount = 0;
                            allFriends.forEach(f => {
                                const dot = f.querySelector('.status');
                                if (dot && (dot.style.background.includes('136') || dot.style.background.includes('rgb(0, 255, 136)'))) {
                                    onlineCount++;
                                }
                            });
                            updateOnlineCount();
                        }
                    });
                }

                // Ordenar amigos: conectados primero, luego desconectados
                friendsArray.sort((a, b) => {
                    if (a.isOnline && !b.isOnline) return -1;
                    if (!a.isOnline && b.isOnline) return 1;
                    return a.username.localeCompare(b.username);
                });

                // Generar HTML ordenado
                let friendsHTML = '';
                friendsArray.forEach(friend => {
                    friendsHTML += `
                        <div class="friend" data-friend-id="${friend.id}" title="${friend.statusDisplay}" data-online="${friend.isOnline}">
                            <div class="status" style="background: ${friend.statusColor};"></div>
                            <span class="friend-name">${friend.username}</span>
                        </div>
                    `;
                });

                friendsContainer.innerHTML = friendsHTML;

                // Asegurar que esté ordenado después de un momento
                setTimeout(() => {
                    sortFriendsList();
                    // Actualizar contador después de que todo esté cargado
                    updateOnlineCount();
                }, 100);
            } else {
                friendsContainer.innerHTML = '<p style=\"font-size: 0.8rem; color: var(--text-dim); text-align: center; padding: 10px;\">No tienes amigos aún<br><span style=\"font-size: 0.7rem;\">¡Agrega algunos!</span></p>';
                updateOnlineCount();
            }
        });

    } catch (error) {
        console.error('Error loading friends:', error);
        document.getElementById('friends-container').innerHTML = '<p style=\"font-size: 0.8rem; color: var(--text-dim); text-align: center; padding: 10px;\">Error al cargar amigos</p>';
    }
}
