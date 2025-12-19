import { currentUser } from "./auth.js";
import { update, ref, database } from "./firebase-config.js";
import { showAchievement, overlay, loader, gameContent, container, stat } from "./ui.js";

let gameInterval;
let score = 0;

export const gameData = {
    snake: {
        title: "Neon Snake Pro",
        emoji: "🐍",
        short: "La evolución definitiva del clásico Snake.",
        long: "Experimenta la adrenalina pura en un entorno de neón generado por algoritmos. En Neon Snake Pro, cada nodo que consumes aumenta no solo tu tamaño, sino también la complejidad del mapa. ¿Tienes los reflejos necesarios para dominar la red?",
        type: "snake"
    },
    pong: {
        title: "Cyber Pong 2077",
        emoji: "🏓",
        short: "Duelo épico contra una IA adaptativa.",
        long: "No es el Pong de tu abuelo. Este simulador cuenta con una IA que aprende de tus movimientos en tiempo real. Cada rebote es un cálculo matemático perfecto. El primer humano en llegar a 10 puntos gana la libertad digital.",
        type: "pong"
    },
    clicker: {
        title: "Crypto Miner Idle",
        emoji: "💎",
        short: "Domina el mercado de las criptomonedas.",
        long: "Haz clic para minar bloques de datos. Invierte tus ganancias en servidores cuánticos y granjas de procesamiento para convertirte en el usuario más rico de la AI-ARCADE. Un juego adictivo de progresión infinita.",
        type: "clicker"
    }
};

export async function launchGame(type) {
    overlay.style.display = 'flex';
    loader.style.display = 'block';
    gameContent.style.display = 'none';
    container.innerHTML = '';
    score = 0;
    stat.innerText = "SCORE: 0";

    // Actualizar estado en Firebase
    if (currentUser && currentUser.id) {
        try {
            const gameNames = {
                'snake': 'Neon Snake',
                'pong': 'Cyber Pong',
                'clicker': 'Crypto Miner'
            };
            await update(ref(database, `users/${currentUser.id}`), {
                currentGame: gameNames[type] || type
            });
        } catch (error) {
            console.error('Error updating game status:', error);
        }
    }

    // Simular carga de IA
    setTimeout(() => {
        loader.style.display = 'none';
        gameContent.style.display = 'block';
        if (type === 'snake') initSnake();
        if (type === 'pong') initPong();
        if (type === 'clicker') initClicker();
    }, 1500);
}

export async function closeGame() {
    overlay.style.display = 'none';
    clearInterval(gameInterval);

    // Limpiar estado de juego en Firebase
    if (currentUser && currentUser.id) {
        try {
            await update(ref(database, `users/${currentUser.id}`), {
                currentGame: null
            });
        } catch (error) {
            console.error('Error clearing game status:', error);
        }
    }
}

// --- SNAKE ---
function initSnake() {
    const canvas = document.createElement('canvas');
    canvas.width = 400; canvas.height = 400;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let box = 20; let snake = [{ x: 200, y: 200 }];
    let food = { x: 100, y: 100 }; let d = "RIGHT";

    document.onkeydown = e => {
        if (e.key === "ArrowLeft" && d !== "RIGHT") d = "LEFT";
        if (e.key === "ArrowUp" && d !== "DOWN") d = "UP";
        if (e.key === "ArrowRight" && d !== "LEFT") d = "RIGHT";
        if (e.key === "ArrowDown" && d !== "UP") d = "DOWN";
    };

    gameInterval = setInterval(() => {
        ctx.fillStyle = "black"; ctx.fillRect(0, 0, 400, 400);
        ctx.fillStyle = "#00ff88";
        snake.forEach(s => ctx.fillRect(s.x, s.y, box, box));
        ctx.fillStyle = "#ff0077"; ctx.fillRect(food.x, food.y, box, box);

        let nx = snake[0].x, ny = snake[0].y;
        if (d === "LEFT") nx -= box; if (d === "UP") ny -= box;
        if (d === "RIGHT") nx += box; if (d === "DOWN") ny += box;

        if (nx === food.x && ny === food.y) {
            score++; stat.innerText = "SCORE: " + score;
            if (score == 5) showAchievement("¡RECOLECTOR DE DATOS! 🐍");
            food = { x: Math.floor(Math.random() * 19) * 20, y: Math.floor(Math.random() * 19) * 20 };
        } else { snake.pop(); }

        let head = { x: nx, y: ny };
        if (nx < 0 || nx >= 400 || ny < 0 || ny >= 400 || snake.some(s => s.x === nx && s.y === ny)) {
            clearInterval(gameInterval); closeGame();
        }
        snake.unshift(head);
    }, 100);
}

// --- PONG ---
function initPong() {
    const canvas = document.createElement('canvas');
    canvas.width = 600; canvas.height = 350;
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let py = 150, by = 175, bx = 300, vx = 5, vy = 5;

    canvas.onmousemove = e => py = e.clientY - canvas.getBoundingClientRect().top - 40;

    gameInterval = setInterval(() => {
        ctx.fillStyle = "black"; ctx.fillRect(0, 0, 600, 400);
        ctx.fillStyle = "#60efff"; ctx.fillRect(10, py, 10, 80);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fill();

        bx += vx; by += vy;
        if (by < 0 || by > 350) vy *= -1;
        if (bx < 20 && by > py && by < py + 80) { vx *= -1.1; score++; stat.innerText = "SCORE: " + score; }
        if (bx > 600) vx *= -1;
        if (bx < 0) { clearInterval(gameInterval); closeGame(); }
    }, 1000 / 60);
}

// --- CLICKER ---
function initClicker() {
    container.innerHTML = `<div onclick="window.incrementClickerScore()" style="font-size:10rem; cursor:pointer; transition:0.1s" onmousedown="this.style.transform='scale(0.8)'" onmouseup="this.style.transform='scale(1)'">💎</div>`;
    // Note: clicker logic slightly refactored to use a window function or re-attach listener
    // But since this string is injected, `onclick` needs a global function.
    // I will attach a temporary global function or use addEventListener after injection.
    const clickerDiv = container.querySelector('div');
    if (clickerDiv) {
        clickerDiv.onclick = () => {
            score++;
            stat.innerText = 'MINADO: ' + score;
            if (score == 20) showAchievement('MAGNATE CRYPTO 💎');
        };
        // Remove the onclick attribute from string to avoid errors if window.incrementClickerScore is missing
        clickerDiv.removeAttribute('onclick');
    }
}
