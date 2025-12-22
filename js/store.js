import { database, ref, set, get, update } from "./firebase-config.js";
import { currentUser } from "./auth.js";
import { showPage, showAchievement, showError } from "./ui.js";

// Función para subir juego
export async function uploadGame(event) {
    if (event) event.preventDefault();

    if (!currentUser || !currentUser.id) {
        const err = document.getElementById('uploadError');
        err.textContent = '❌ Debes iniciar sesión para subir un juego';
        err.style.display = 'block';
        setTimeout(() => {
            err.style.display = 'none';
        }, 3000);
        return;
    }

    const gameName = document.getElementById('gameName').value;
    const gameImage = document.getElementById('gameImage').value;
    const gameCategory = document.getElementById('gameCategory').value;
    const gameShortDesc = document.getElementById('gameShortDesc').value;
    const gameLongDesc = document.getElementById('gameLongDesc').value;
    const gameUrl = document.getElementById('gameUrl').value;
    const gamePrice = parseInt(document.getElementById('gamePrice').value);

    try {
        const gameId = Date.now().toString();
        const gameData = {
            id: gameId,
            name: gameName,
            image: gameImage,
            category: gameCategory,
            shortDescription: gameShortDesc,
            longDescription: gameLongDesc,
            url: gameUrl,
            price: gamePrice,
            author: currentUser.username,
            authorId: currentUser.id,
            createdAt: Date.now(),
            downloads: 0,
            rating: 0,
            approved: false  // 🔒 Sistema de moderación: False por defecto
        };

        // Guardar en Firebase
        await set(ref(database, `games/${gameId}`), gameData);

        // Mostrar mensaje de éxito
        const successEl = document.getElementById('uploadSuccess');
        successEl.innerHTML = '✅ ¡Juego publicado exitosamente!';
        successEl.style.display = 'block';
        document.getElementById('uploadGameForm').reset();

        // Ocultar mensaje después de 3 segundos
        setTimeout(() => {
            successEl.style.display = 'none';
        }, 3000);

        // Recargar mis juegos
        loadMyGames();

    } catch (error) {
        console.error('Error uploading game:', error);
        const err = document.getElementById('uploadError');
        err.textContent = '❌ Error al publicar el juego. Intenta de nuevo.';
        err.style.display = 'block';
        setTimeout(() => {
            err.style.display = 'none';
        }, 3000);
    }
}

// Cargar mis juegos publicados
export async function loadMyGames() {
    if (!currentUser || !currentUser.id) return;

    try {
        const gamesRef = ref(database, 'games');
        const snapshot = await get(gamesRef);

        if (snapshot.exists()) {
            const allGames = snapshot.val();
            const myGames = Object.values(allGames).filter(game => game.authorId === currentUser.id);

            const container = document.getElementById('myGamesContainer');

            if (myGames.length > 0) {
                let html = '';
                myGames.forEach(game => {
                    // Sistema de moderación invisible - No mostrar badges para trollear spammers 😎
                    html += `
                        <div style="background: rgba(255,255,255,0.03); border-radius: 12px; padding: 20px; border: 1px solid rgba(255,255,255,0.1); display: flex; justify-content: space-between; align-items: center;">
                            <div style="display: flex; align-items: center; gap: 20px;">
                                <img src="${game.image}" alt="${game.name}" style="width: 60px; height: 60px; object-fit: cover; border-radius: 8px;" onerror="this.style.display='none'">
                                <div>
                                    <div style="font-weight: bold; color: var(--text-main); font-size: 1.1rem;">${game.name}</div>
                                    <div style="font-size: 0.85rem; color: var(--text-dim);">${game.category} • ${game.price === 0 ? 'GRATIS' : game.price + ' créditos'}</div>
                                    <div style="font-size: 0.8rem; color: var(--accent); margin-top: 5px;">${game.downloads} descargas</div>
                                </div>
                            </div>
                            <button onclick="deleteGame('${game.id}')" style="background: rgba(255,0,0,0.2); border: 1px solid #ff0000; padding: 8px 15px; border-radius: 8px; color: #ff6b6b; cursor: pointer; font-size: 0.85rem; font-family: 'Rajdhani', sans-serif; font-weight: bold;">ELIMINAR</button>
                        </div>
                    `;
                });
                container.innerHTML = html;
            } else {
                container.innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 20px;">No has publicado ningún juego aún</p>';
            }
        }
    } catch (error) {
        console.error('Error loading my games:', error);
    }
}

// Eliminar juego
export async function deleteGame(gameId) {
    if (!confirm('¿Estás seguro de que quieres eliminar este juego?')) return;

    try {
        await set(ref(database, `games/${gameId}`), null);
        showAchievement('Juego eliminado correctamente');
        loadMyGames();
    } catch (error) {
        console.error('Error deleting game:', error);
        showAchievement('Error al eliminar el juego');
    }
}

// Cargar juegos en la tienda
export async function loadStoreGames() {
    try {
        const gamesRef = ref(database, 'games');
        const snapshot = await get(gamesRef);

        if (snapshot.exists()) {
            // 🔒 FILTRO DE MODERACIÓN TROLLEO: 
            // - Usuarios normales: Solo ven juegos aprobados
            // - Creador: Ve sus propios juegos aunque no estén aprobados (para trollear)
            const userId = currentUser ? currentUser.id : null;
            const allGames = Object.values(snapshot.val()).filter(game =>
                game.approved === true || game.authorId === userId
            );

            // Hero Banner: Most Downloaded Game
            if (allGames.length > 0) {
                try {
                    const mostPlayed = [...allGames].sort((a, b) => (b.downloads || 0) - (a.downloads || 0))[0];
                    const heroSection = document.getElementById('hero-section');
                    const heroTitle = document.getElementById('hero-title');
                    const heroDesc = document.getElementById('hero-desc');
                    const heroBtn = document.getElementById('hero-btn');

                    if (mostPlayed && heroSection) {
                        heroTitle.textContent = mostPlayed.name.toUpperCase();
                        heroDesc.textContent = mostPlayed.shortDescription;
                        // Use the cleaned up style from styles.css but override image
                        heroSection.style.backgroundImage = `linear-gradient(to right, rgba(15, 23, 42, 0.9), rgba(15, 23, 42, 0.4)), url('${mostPlayed.image}')`;

                        heroBtn.onclick = () => viewGameDetails(mostPlayed.id);
                    }
                } catch (e) {
                    console.error("Error updating hero banner:", e);
                }
            }

            // Sugeridos para ti (aleatorios, máximo 6)
            const shuffled = [...allGames].sort(() => 0.5 - Math.random());
            const suggestedGames = shuffled.slice(0, 6);
            displayGames(suggestedGames, 'suggestedGamesGrid');

            // Juegos recientes (últimos 6)
            const recentGames = allGames.sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);
            displayGames(recentGames, 'recentGamesGrid');

            // Juegos gratis (primeros 6)
            const freeGames = allGames.filter(game => game.price === 0).slice(0, 6);
            displayGames(freeGames, 'freeGamesGrid');

            // Todos los juegos
            displayGames(allGames, 'allGamesGrid');
        } else {
            // No hay juegos, mostrar mensaje
            if (document.getElementById('suggestedGamesGrid')) document.getElementById('suggestedGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles aún. ¡Sé el primero en subir uno!</p>';
            if (document.getElementById('recentGamesGrid')) document.getElementById('recentGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles aún. ¡Sé el primero en subir uno!</p>';
            if (document.getElementById('freeGamesGrid')) document.getElementById('freeGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos gratis disponibles</p>';
            if (document.getElementById('allGamesGrid')) document.getElementById('allGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles</p>';
        }
    } catch (error) {
        console.error('Error loading store games:', error);
    }
}

// Mostrar juegos en un grid
function displayGames(games, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (games.length === 0) {
        container.innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos en esta categoría</p>';
        return;
    }

    let html = '';
    games.forEach(game => {
        html += `
            <div class="game-card" onclick="viewGameDetails('${game.id}')" style="cursor: pointer;">
                <div class="game-thumb" style="background-image: url('${game.image}'); background-size: cover; background-position: center;"></div>
                <div class="game-info" style="padding: 20px;">
                    <h4>${game.name}</h4>
                    <p style="color: var(--text-dim); font-size: 0.9rem;">${game.category}</p>
                    <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center;">
                        <p style="font-weight: bold; color: var(--accent);">${game.price === 0 ? 'GRATIS' : '💎 ' + game.price}</p>
                        <p style="font-size: 0.8rem; color: var(--text-dim);">por ${game.author}</p>
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Ver detalles de un juego de la tienda
export async function viewGameDetails(gameId) {
    try {
        const gameRef = ref(database, `games/${gameId}`);
        const snapshot = await get(gameRef);

        if (snapshot.exists()) {
            const game = snapshot.val();

            document.getElementById('det-title').innerText = game.name;
            document.getElementById('det-img').style.backgroundImage = `url('${game.image}')`;
            document.getElementById('det-img').style.backgroundSize = 'cover';
            document.getElementById('det-img').style.backgroundPosition = 'center';
            document.getElementById('det-img').innerText = '';
            document.getElementById('det-short-desc').innerText = game.shortDescription;
            document.getElementById('det-long-desc').innerText = game.longDescription;

            // Botón de jugar
            const playBtn = document.getElementById('det-play-btn');
            playBtn.onclick = async () => {
                window.open(game.url, '_blank');

                // Verificar si ya está en la biblioteca
                const isInLibrary = await checkIfInLibrary(gameId);

                if (!isInLibrary) {
                    // Solo incrementar descargas y agregar a biblioteca si no lo tiene
                    await incrementDownloads(gameId);
                    await addToLibrary(gameId);
                    showAchievement('Juego agregado a tu biblioteca');
                } else {
                    showAchievement('Abriendo juego...');
                }
            };

            showPage('details-page');
        }
    } catch (error) {
        console.error('Error loading game details:', error);
    }
}

// Incrementar contador de descargas
async function incrementDownloads(gameId) {
    try {
        const gameRef = ref(database, `games/${gameId}`);
        const snapshot = await get(gameRef);

        if (snapshot.exists()) {
            const game = snapshot.val();
            await update(gameRef, {
                downloads: (game.downloads || 0) + 1
            });
        }
    } catch (error) {
        console.error('Error incrementing downloads:', error);
    }
}

// Cargar página de tendencias
export async function loadTrendsPage() {
    try {
        // Contar usuarios registrados (siempre, independiente de si hay juegos)
        const usersRef = ref(database, 'users');
        const usersSnapshot = await get(usersRef);
        const totalUsers = usersSnapshot.exists() ? Object.keys(usersSnapshot.val()).length : 0;

        const gamesRef = ref(database, 'games');
        const snapshot = await get(gamesRef);

        const topGamesGrid = document.getElementById('topGamesGrid');

        if (snapshot.exists()) {
            // 🔒 FILTRO DE MODERACIÓN TROLLEO: Creador ve sus juegos aunque no estén aprobados
            const userId = currentUser ? currentUser.id : null;
            const allGames = Object.values(snapshot.val()).filter(game =>
                game.approved === true || game.authorId === userId
            );

            // Calcular estadísticas globales
            const totalDownloads = allGames.reduce((sum, game) => sum + (game.downloads || 0), 0);
            const totalGames = allGames.length;

            // Actualizar estadísticas
            document.getElementById('trendsStatsGrid').innerHTML = `
                <div style="background: rgba(0,255,136,0.1); border-radius: 12px; padding: 20px; border: 1px solid rgba(0,255,136,0.3);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--accent); margin-bottom: 5px;">${totalDownloads.toLocaleString()}</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Total Descargas</div>
                </div>
                <div style="background: rgba(255,136,0,0.1); border-radius: 12px; padding: 20px; border: 1px solid rgba(255,136,0,0.3);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--accent-2); margin-bottom: 5px;">${totalGames}</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Juegos Disponibles</div>
                </div>
                <div style="background: rgba(255,255,255,0.05); border-radius: 12px; padding: 20px; border: 1px solid rgba(255,255,255,0.1);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--text-main); margin-bottom: 5px;">${totalUsers}</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Usuarios Registrados</div>
                </div>
            `;

            // Top juegos ordenados por descargas
            const topGames = allGames.sort((a, b) => (b.downloads || 0) - (a.downloads || 0)).slice(0, 3);

            let html = '';
            topGames.forEach((game, index) => {
                const badges = ['var(--accent)', 'var(--accent-2)', 'rgba(255,255,255,0.2)'];
                const badgeColors = ['#000', '#000', 'var(--text-main)'];
                html += `
                    <div class="game-card" onclick="viewGameDetails('${game.id}')" style="position: relative; cursor: pointer;">
                        <div style="position: absolute; top: 10px; right: 10px; background: ${badges[index]}; color: ${badgeColors[index]}; padding: 5px 10px; border-radius: 5px; font-weight: bold; font-size: 0.8rem;">#${index + 1}</div>
                        <div class="game-thumb" style="background-image: url('${game.image}'); background-size: cover; background-position: center;"></div>
                        <div class="game-info" style="padding: 20px;">
                            <h4>${game.name}</h4>
                            <p style="color: var(--text-dim); font-size: 0.9rem;">${game.category}</p>
                            <div style="margin-top: 10px; display: flex; justify-content: space-between; align-items: center;">
                                <p style="font-weight: bold; color: var(--accent);">${game.price === 0 ? 'GRATIS' : '💎 ' + game.price}</p>
                                <span style="color: var(--accent-2); font-size: 0.85rem;">↗ ${game.downloads || 0} descargas</span>
                            </div>
                        </div>
                    </div>
                `;
            });

            if (topGamesGrid) topGamesGrid.innerHTML = html || '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles</p>';
        } else {
            if (topGamesGrid) topGamesGrid.innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles</p>';
            document.getElementById('trendsStatsGrid').innerHTML = `
                <div style="background: rgba(0,255,136,0.1); border-radius: 12px; padding: 20px; border: 1px solid rgba(0,255,136,0.3);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--accent); margin-bottom: 5px;">0</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Total Descargas</div>
                </div>
                <div style="background: rgba(255,136,0,0.1); border-radius: 12px; padding: 20px; border: 1px solid rgba(255,136,0,0.3);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--accent-2); margin-bottom: 5px;">0</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Juegos Disponibles</div>
                </div>
                <div style="background: rgba(255,255,255,0.05); border-radius: 12px; padding: 20px; border: 1px solid rgba(255,255,255,0.1);">
                    <div style="font-size: 2rem; font-weight: bold; color: var(--text-main); margin-bottom: 5px;">${totalUsers}</div>
                    <div style="color: var(--text-dim); font-size: 0.9rem;">Usuarios Registrados</div>
                </div>
            `;
        }
    } catch (error) {
        console.error('Error loading trends:', error);
    }
}

// Cargar biblioteca del usuario
export async function loadLibraryPage() {
    // Verificar si hay usuario en localStorage
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    const user = currentUser || storedUser;

    if (!user || !user.id) {
        document.getElementById('myLibraryGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">Inicia sesión para ver tu biblioteca</p>';
        return;
    }

    try {
        const userRef = ref(database, `users/${user.id}/library`);
        const snapshot = await get(userRef);

        if (snapshot.exists()) {
            const libraryIds = Object.keys(snapshot.val());

            const gamesRef = ref(database, 'games');
            const gamesSnapshot = await get(gamesRef);

            if (gamesSnapshot.exists()) {
                const allGames = gamesSnapshot.val();
                const libraryGames = libraryIds
                    .map(id => allGames[id])
                    .filter(game => game); // Filtrar juegos que ya no existen

                if (libraryGames.length > 0) {
                    let html = '';
                    libraryGames.forEach(game => {
                        html += `
                            <div class="game-card" onclick="viewGameDetails('${game.id}')" style="cursor: pointer;">
                                <div class="game-thumb" style="background-image: url('${game.image}'); background-size: cover; background-position: center;"></div>
                                <div class="game-info" style="padding: 20px;">
                                    <h4>${game.name}</h4>
                                    <p style="color: var(--text-dim); font-size: 0.9rem;">${game.category}</p>
                                    <div style="margin-top: 10px;">
                                        <button class="btn-play" style="padding: 8px 15px; font-size: 0.8rem; width: 100%;" onclick="event.stopPropagation(); window.open('${game.url}', '_blank')">JUGAR</button>
                                    </div>
                                </div>
                            </div>
                        `;
                    });
                    document.getElementById('myLibraryGamesGrid').innerHTML = html;
                } else {
                    document.getElementById('myLibraryGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No has descargado ningún juego aún</p>';
                }
            } else {
                document.getElementById('myLibraryGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No hay juegos disponibles</p>';
            }
        } else {
            document.getElementById('myLibraryGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">No has descargado ningún juego aún</p>';
        }
    } catch (error) {
        console.error('Error loading library:', error);
        document.getElementById('myLibraryGamesGrid').innerHTML = '<p style="color: var(--text-dim); text-align: center; padding: 40px; grid-column: 1/-1;">Error al cargar la biblioteca</p>';
    }
}

// Verificar si el juego ya está en la biblioteca
export async function checkIfInLibrary(gameId) {
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    const user = currentUser || storedUser;

    if (!user || !user.id) {
        return false;
    }

    try {
        const libraryRef = ref(database, `users/${user.id}/library/${gameId}`);
        const snapshot = await get(libraryRef);
        return snapshot.exists();
    } catch (error) {
        console.error('Error checking library:', error);
        return false;
    }
}

// Agregar juego a biblioteca cuando se descarga
export async function addToLibrary(gameId) {
    const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
    const user = currentUser || storedUser;

    if (!user || !user.id) {
        return;
    }

    try {
        await set(ref(database, `users/${user.id}/library/${gameId}`), true);
    } catch (error) {
        console.error('Error adding to library:', error);
    }
}
