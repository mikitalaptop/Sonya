const SECRET_WORD = "таксики"; 
const START_DATE = new Date("2025-06-21T18:30:00"); 

const PLAYLIST = [
    { src: "music/bg-music.mp3", title: "Вера Брежнева и Артур Пирожков - Луна 🌙" },
    { src: "music/song1.mp3", title: "Градусы - Хочется" },
    { src: "music/song2.mp3", title: "Мумий Тролль - Малыш" },
    { src: "music/song3.mp3", title: "Arctic Monkeys - I Wanna Be Yours" },
    { src: "music/song4.mp3", title: "БИ-2 - Вечная любовь" },
    { src: "music/song5.mp3", title: "Валерий Меладзе - Вера" },
    { src: "music/song6.mp3", title: "Би-2 - Лайки" },
    { src: "music/song7.mp3", title: "Валерий Меладзе - Самба белого мотылька" },
    { src: "music/song8.mp3", title: "Валерий Меладзе feat. Вахтанг - Свет Уходящего Солнца" },
    { src: "music/song9.mp3", title: "Би-2 - Шамбала" },
    { src: "music/song10.mp3", title: "Кореш - глаза не врут" },
    { src: "music/song11.mp3", title: "Нюша - Вою На Луну" },
    { src: "music/song12.mp3", title: "Сергей Лазарев - Это всё она" },
    { src: "music/song13.mp3", title: "Стас Ярушин - Кто Я" },
    { src: "music/song14.mp3", title: "NikitA - Машина" },
    { src: "music/song15.mp3", title: "Quest Pistols Show - Клетка" }
];

let SONGS_QUIZ = [];

function generateRandomQuiz() {
    let shuffledSongs = [...PLAYLIST].sort(() => 0.5 - Math.random());
    
    let selectedSongs = shuffledSongs.slice(0, 3);
    
    SONGS_QUIZ = selectedSongs.map(currentTrack => {
        let poolOfOthers = PLAYLIST.filter(t => t.title !== currentTrack.title);
        let wrongAnswers = poolOfOthers.sort(() => 0.5 - Math.random()).slice(0, 2).map(t => t.title);
        
        let allOptions = [currentTrack.title, ...wrongAnswers].sort(() => 0.5 - Math.random());
        
        return {
            src: currentTrack.src,
            answer: currentTrack.title,
            options: allOptions
        };
    });
}

const LOVE_NOTES = [
    "Ты — причина моей улыбки. ❤️",
    "Мне безумно нравится твоя улыбка и то, как миленько ты смеешься. ✨",
    "С тобой даже самое обычное молчание становится особенным. 🌸",
    "Я обожаю твои объятия, в них я чувствую себя дома.",
    "Ты делаешь этот мир намного ярче и добрее одним своим присутствием. 👑",
    "Обожаю пересматривать твои фотографии, ты у меня правда самая красивая! 😍",
    "Спасибо тебе за твою нежность, заботу и теплоту. Нам очень повезло друг с другом.",
    "Каждый день с тобой — это лучшее, что со мной случалось. 🌹"
];

const WHEEL_PRIZES = [
    "Массаж спинки 💆‍♀️",
    "Поцелуй в носик 💋",
    "Поцелуй в губки 💋",
    "Кушаем то, что ты захочешь",
    "Просмотр фильма 🎬",
    "Крепкие объятия 🫂",
    "Подарочек-сюрприз 🎁",
    "Любой твой каприз 👑"
];

let currentTrackIndex = 0;       
let currentPlaylistIndex = 0;   
let isPlaying = true;           
let isSpinning = false;          
const ITEM_HEIGHT = 60;          

function checkPassword() {
    const input = document.getElementById('password-input').value.trim().toLowerCase();
    if (input === SECRET_WORD.toLowerCase()) {
        // Создаем случайную викторину из всего пула треков
        generateRandomQuiz();
        
        document.getElementById('screen-password').classList.add('hidden');
        document.getElementById('screen-game').classList.remove('hidden');
        startMusicGame(); 
    } else {
        alert("Неверное кодовое слово! Попробуй еще раз, Сонечка 😉");
    }
}

// ==========================================
// 3. ЛОГИКА ЭКРАНА 2: МУЗЫКАЛЬНАЯ ВИКТОРИНА
// ==========================================
function startMusicGame() {
    const quiz = SONGS_QUIZ[currentTrackIndex];
    const audio = document.getElementById('game-audio');
    
    audio.src = quiz.src;
    
    // Запуск воспроизведения
    audio.play().catch(err => console.log("Автозвук активирован пользователем:", err));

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
        } else {
            // ФИНАЛ: Переходим на главный экран и запускаем первую песню из PLAYLIST
            currentPlaylistIndex = 0; 
            isPlaying = true;
            winGame();
        }
    } else {
        alert("Не угадала!) Прислушайся получше ❤️");
    }
}

function winGame() {
    document.getElementById('screen-game').classList.add('hidden');
    document.getElementById('screen-main').classList.remove('hidden');
    
    renderSidebarPlaylist();
    initPlayer();
    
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

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar-menu');
    sidebar.classList.toggle('open');
}

function toggleMusicAccordion() {
    const playlistContainer = document.getElementById('sidebar-playlist');
    const arrow = document.getElementById('accordion-arrow');
    
    playlistContainer.classList.toggle('accordion-open');
    if (arrow) arrow.classList.toggle('rotated');
}

function renderSidebarPlaylist() {
    const container = document.getElementById('sidebar-playlist');
    if (!container) return;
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

function selectTrackFromMenu(index) {
    currentPlaylistIndex = index;
    isPlaying = true; 
    initPlayer();
    toggleSidebar(); 
}

// ==========================================
// 5. ЛОГИКА УПРАВЛЕНИЯ НИЖНИМ ПЛЕЕРОМ
// ==========================================
function initPlayer() {
    const audio = document.getElementById('game-audio');
    const track = PLAYLIST[currentPlaylistIndex];
    
    audio.src = track.src;
    audio.loop = false; 
    document.getElementById('player-track-title').innerText = track.title;
    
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
// 6. ФУНКЦИИ ВСПЛЫВАЮЩИХ ОКОН
// ==========================================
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
    
    const myTelegramUsername = "mikitabear"; 
    const text = encodeURIComponent(`Привет! Я заглянула на твой сайт и хочу: ${wishText} ❤️`);
    
    // ✅ ДОБАВЛЕН СЛЕШ после t.me/
    window.open(`https://t.me/${myTelegramUsername}?text=${text}`, '_blank');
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
