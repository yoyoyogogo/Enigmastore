import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

// Your web app's Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyCw0v9mVUpOO8HYYfHLhyzkgIMfoBljJcQ",
    authDomain: "fortnite-8012b.firebaseapp.com",
    databaseURL: "https://fortnite-8012b-default-rtdb.firebaseio.com",
    projectId: "fortnite-8012b",
    storageBucket: "fortnite-8012b.firebasestorage.app",
    messagingSenderId: "862924450554",
    appId: "1:862924450554:web:b01ab7f85afa7965c2f743",
    measurementId: "G-8Q997GYMM2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

console.log('Firebase initialized successfully');

export { app, database, ref, set, get, update, onValue };
