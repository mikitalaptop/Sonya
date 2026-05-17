// ==========================================
// 1. ОСНОВНЫЕ НАСТРОЙКИ САЙТА И ДАТЫ
// ==========================================
const SECRET_WORD = "любимая"; 
const START_DATE = new Date("2025-06-21T18:30:00");

// База данных для музыкальной викторины (Экран 2)
const SONGS_QUIZ = [
    { 
        src: "music/song1.mp3", 
        answer: "Градусы - Хочется", 
        options: ["Градусы - Голая", "Градусы - Хочется", "Пицца - Оружие"] 
    },
    { 
        src: "music/song2.mp3", 
        answer: "Мумий Тролль - Малыш", 
        options: ["Мумий Тролль - Невеста", "Nikita - Машина", "Мумий Тролль - Малыш"] 
    }
];

// Плейлист для полноценного плеера и бокового меню (Экран 3)
const PLAYLIST = [
    { src: "music/bg-music.mp3", title: "Романтический фон ✨" },
    { src: "music/song1.mp3", title: "Градусы - Хочется" },
    { src: "music/song2.mp3", title: "Мумий Тролль - Малыш" }
];

// Список записок для баночки комплиментов
const LOVE_NOTES = [
    "Ты — причина моей самой искренней улыбки. ❤️",
    "Мне безумно нравится твоя улыбка и то, как забавно ты смеешься. ✨",
    "С тобой даже самое обычное молчание становится особенным. 🌸",
    "Я обожаю твои объятия, в них я чувствую себя дома.",
    "Ты делаешь этот мир намного ярче и добрее одним своим присутствием. 👑",
    "Обожаю пересматривать твои фотографии, ты у меня самая красивая! 😍",
    "Спасибо тебе за твою нежность, заботу и теплоту. Нам очень повезло друг с другом.",
    "Каждый день с тобой — это лучшее, что со мной случалось. 🌹"
];

// Список призов для анимированного колеса фортуны
const WHEEL_PRIZES = [
    "Массаж спинки 💆‍♀️",
    "Поцелуй в носик 💋",
    "Поход в ресторан 🍽️",
    "Твой любимый десерт 🍰",
    "Просмотр фильма 🎬",
    "Крепкие объятия 🫂",
    "Подарочек-сюрприз 🎁",
    "Любой твой каприз 👑"
];

// Глобальные переменные управления
let currentTrackIndex = 0;       // Для викторины
let currentPlaylistIndex = 0;   // Для плейлиста в главном меню
let isPlaying = true;           // Статус плеера
let isSpinning = false;          // Статус прокрутки колеса
const ITEM_HEIGHT = 60;          // Высота элемента в рулетке колеса (для CSS)

// ==========================================
// 2. ЛОГИКА ЭКРАНА 1: ПРОВЕРКА ПАРОЛЯ
// ==========================================
function checkPassword() {
    const input = document.getElementById('password-input').value.trim().toLowerCase();
    if (input === SECRET_WORD.toLowerCase()) {
        document.getElementById('screen-password').classList.add('hidden');
        document.getElementById('screen-game').classList.remove('hidden');
        startMusicGame(); 
    } else {
        alert("Неверное кодовое слово! Попробуй еще раз, солнце 😉");
    }
}

// ==========================================
// 3. ЛОГИКА ЭКРАНА 2: МУЗЫКАЛЬНАЯ ВИКТОРИНА
// ==========================================
function startMusicGame() {
    const quiz = SONGS_QUIZ[currentTrackIndex];
    const audio = document.getElementById('game-audio');
    
    audio.src = quiz.src;

    const container = document.getElementById('music-options');
    container.innerHTML = ""; 

    quiz.options.forEach(option => {
        const btn = document.createElement('button');
        btn.innerText = option;
        btn.onclick = () => checkSongAnswer(option);
        container.appendChild(btn);
    });
}

function checkSongAnswer(selectedOption) {
    const quiz = SONGS_QUIZ[currentTrackIndex];
    const audio = document.getElementById('game-audio');

    if (selectedOption === quiz.answer) {
        currentTrackIndex++;
        
        if (currentTrackIndex < SONGS_QUIZ.length) {
            startMusicGame();
            audio.play().catch(err => console.log("Блокировка звука браузером:", err));
        } else {
            // ФИНАЛ ИГРЫ: Как вы и просили, музыка (bg-music.mp3) начинает играть САМА в ту же миллисекунду клика
            currentPlaylistIndex = 0; 
            isPlaying = true;
            winGame();
        }
    } else {
        alert("Мимо! Прислушайся получше ❤️");
    }
}

function winGame() {
    // Переключаем экраны
    document.getElementById('screen-game').classList.add('hidden');
    document.getElementById('screen-main').classList.remove('hidden');
    
    // Генерируем плейлист в боковой шторке
    renderSidebarPlaylist();
    
    // Инициализируем полноценный плеер главного меню
    initPlayer();
    
    // Запускаем живой круглый таймер
    updateTimer();
    setInterval(updateTimer, 1000);
}

// ==========================================
// 4. ЛОГИКА ЭКРАНА 3: ТАЙМЕР И БОКОВОЕ МЕНЮ
// ==========================================
function updateTimer() {
    const now = new Date();
    const diff = now - START_DATE; 
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24).toString().padStart(2, '0');
    const minutes = Math.floor((diff / (1000 * 60)) % 60).toString().padStart(2, '0');
    const seconds = Math.floor((diff / 1000) % 60).toString().padStart(2, '0');

    document.getElementById('days').innerText = days;
    document.getElementById('time-hours').innerText = `${hours}:${minutes}:${seconds}`;
}

// Открытие и закрытие боковой шторки
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar-menu');
    sidebar.classList.toggle('open');
}

// Рендеринг списка треков в боковом меню
function renderSidebarPlaylist() {
    const container = document.getElementById('sidebar-playlist');
    container.innerHTML = ""; 

    PLAYLIST.forEach((track, index) => {
        const btn = document.createElement('button');
        btn.className = "playlist-item-btn";
        btn.innerText = track.title;
        btn.id = `sidebar-track-${index}`;
        btn.onclick = () => selectTrackFromMenu(index);
        container.appendChild(btn);
    });
}

// Выбор песни из меню шторки
function selectTrackFromMenu(index) {
    currentPlaylistIndex = index;
    isPlaying = true; 
    initPlayer();
    toggleSidebar(); // Скрываем шторку после выбора
}

// ==========================================
// 5. ЛОГИКА УПРАВЛЕНИЯ НИЖНИМ ПЛЕЕРОМ
// ==========================================
function initPlayer() {
    const audio = document.getElementById('game-audio');
    const track = PLAYLIST[currentPlaylistIndex];
    
    audio.src = track.src;
    audio.loop = false; // Треки переключаются по очереди
    document.getElementById('player-track-title').innerText = track.title;
    
    // Обновляем подсветку активного трека в боковом меню
    document.querySelectorAll('.playlist-item-btn').forEach(el => el.classList.remove('active-track'));
    const activeBtn = document.getElementById(`sidebar-track-${currentPlaylistIndex}`);
    if (activeBtn) activeBtn.classList.add('active-track');
    
    if (isPlaying) {
        audio.play().catch(err => console.log("Ошибка автовоспроизведения:", err));
        document.getElementById('play-pause-btn').innerText = "⏸";
    } else {
        audio.pause();
        document.getElementById('play-pause-btn').innerText = "▶";
    }

    // Когда песня доиграла, включается следующая
    audio.onended = function() {
        nextTrack();
    };
}

function togglePlay() {
    const audio = document.getElementById('game-audio');
    const btn = document.getElementById('play-pause-btn');
    
    if (audio.paused) {
        audio.play().catch(err => console.log(err));
        btn.innerText = "⏸";
        isPlaying = true;
    } else {
        audio.pause();
        btn.innerText = "▶";
        isPlaying = false;
    }
}

function nextTrack() {
    currentPlaylistIndex = (currentPlaylistIndex + 1) % PLAYLIST.length;
    initPlayer();
}

function prevTrack() {
    currentPlaylistIndex = (currentPlaylistIndex - 1 + PLAYLIST.length) % PLAYLIST.length;
    initPlayer();
}

// ==========================================
// 6. ФУНКЦИИ ВСПЛЫВАЮЩИХ ОКОН (БАНОЧКА, КОЛЕСО, РУЛЕТКА)
// ==========================================

// БАНОЧКА С ЗАПИСКАМИ
function openJar() {
    document.getElementById('modal-jar').classList.remove('hidden');
    document.getElementById('modal-jar').style.display = 'flex';
    getRandomNote(); 
}
function closeJar() {
    const modal = document.getElementById('modal-jar');
    modal.classList.add('hidden');
    modal.style.display = 'none';
}
function getRandomNote() {
    const textElement = document.getElementById('note-text');
    textElement.style.opacity = 0;
    setTimeout(() => {
        const randomIndex = Math.floor(Math.random() * LOVE_NOTES.length);
        textElement.innerText = LOVE_NOTES[randomIndex];
        textElement.style.opacity = 1;
    }, 200);
}

// СТИЛЬНОЕ КОЛЕСО ФОРТУНЫ (СЛОТ-МАШИНА)
function spinWheel() {
    const modal = document.getElementById('modal-wheel');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    
    const strip = document.getElementById('wheel-strip');
    strip.style.transition = 'none';
    strip.style.transform = 'translateY(0px)';
    
    let htmlContent = "";
    for (let i = 0; i < 5; i++) {
        WHEEL_PRIZES.forEach(prize => {
            htmlContent += `<div class="slot-item">${prize}</div>`;
        });
    }
    strip.innerHTML = htmlContent;
}
function closeWheel() {
    if (isSpinning) return;
    const modal = document.getElementById('modal-wheel');
    modal.classList.add('hidden');
    modal.style.display = 'none';
}
function startSpin() {
    if (isSpinning) return;
    isSpinning = true;
    
    const strip = document.getElementById('wheel-strip');
    const spinButton = document.getElementById('spin-btn');
    
    document.querySelectorAll('.slot-item').forEach(el => el.classList.remove('wheel-winner-active'));
    spinButton.disabled = true;
    spinButton.style.opacity = 0.5;

    const winningIndex = Math.floor(Math.random() * WHEEL_PRIZES.length);
    const targetSet = 3; 
    const totalTargetIndex = (targetSet * WHEEL_PRIZES.length) + winningIndex;
    const finalOffset = -(totalTargetIndex * ITEM_HEIGHT);

    strip.style.transition = 'transform 4s cubic-bezier(0.1, 0.8, 0.1, 1)';
    strip.style.transform = `translateY(${finalOffset}px)`;

    setTimeout(() => {
        isSpinning = false;
        spinButton.disabled = false;
        spinButton.style.opacity = 1;
        const items = document.querySelectorAll('.slot-item');
        items[totalTargetIndex].classList.add('wheel-winner-active');
    }, 4000);
}

// КНИГА ПОЖЕЛАНИЙ
function openWishes() {
    const modal = document.getElementById('modal-wishes');
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    document.getElementById('wish-input').value = "";
}
function closeWishes() {
    const modal = document.getElementById('modal-wishes');
    modal.classList.add('hidden');
    modal.style.display = 'none';
}
function sendWish() {
    const wishText = document.getElementById('wish-input').value.trim();
    if (wishText === "") { alert("Напиши сначала что-нибудь, солнышко 😉"); return; }
    
    // ВНИМАНИЕ: Обязательно впишите свой чистый ник без знака @ вместо шаблона
    const myTelegramUsername = "ваш_ник_в_телеграме"; 
    
    const text = encodeURIComponent(`Привет! Я заглянула на твой сайт и хочу: ${wishText} ❤️`);
    window.open(`https://t.me{myTelegramUsername}?text=${text}`, '_blank');
    closeWishes();
}

// ==========================================
// 7. ЕДИНЫЙ ОБРАБОТЧИК КЛИКОВ НА ТЕМНЫЙ ФОН
// ==========================================
window.onclick = function(event) {
    const modalJar = document.getElementById('modal-jar');
    const modalWheel = document.getElementById('modal-wheel');
    const modalWishes = document.getElementById('modal-wishes');
    const sidebar = document.getElementById('sidebar-menu');
    const toggleBtn = document.getElementById('menu-toggle-btn');
    
    if (event.target === modalJar) closeJar();
    if (event.target === modalWheel) closeWheel();
    if (event.target === modalWishes) closeWishes();
    
    if (sidebar && sidebar.classList.contains('open') && !sidebar.contains(event.target) && event.target !== toggleBtn) {
        toggleSidebar();
    }
}
