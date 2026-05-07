/**
 * OYUN VERİ YAPISI (STATE) 
 */
let game = {
    money: 200,
    population: 0,
    level: 1,
    xp: 0,
    nextLevelXp: 100,
    seeds: { wheat: 5, corn: 0 },
    storage: { wheat: 0, flour: 0, corn: 0, oil: 0 },
    currentGridIndex: 0,
    grids: [{ name: "Başlangıç Bölgesi", data: Array(25).fill(null), stats: { houses: 0, farms: 0, factories: 0 } }],
    buildings: { house: 0, farm_wheat: 0, farm_corn: 0, factory_flour: 0, factory_oil: 0 },
    orders:[],
    missions:[]
};

// Global yardımcı değişkenler
let currentUser=null;
let selectedBuilding = "house";
let currentAuthMode = 'login'; // Yeni: Giriş/Kayıt modu

/**
 * SÖZLÜK VE İSTATİSTİKLER
 */
const translations = {
    "wheat": "Buğday", "corn": "Mısır", "flour": "Un", "oil": "Yağ",
    "house": "Ev", "farm_wheat": "Buğday Tarlası", "farm_corn": "Mısır Tarlası",
    "factory_flour": "Değirmen (Un)", "factory_oil": "Yağ Fabrikası"
};

const bStats = {
    house: { cost: 50, emoji: "🏠", type: "res" },
    farm_wheat: { cost: 40, emoji: "🌾", type: "farm", seed: "wheat", time: 10 },
    farm_corn: { cost: 100, emoji: "🌽", type: "farm", seed: "corn", time: 20 },
    factory_flour: { cost: 200, emoji: "🍞", type: "fact", in: "wheat", out: "flour", req: 5 },
    factory_oil: { cost: 450, emoji: "🌻", type: "fact", in: "corn", out: "oil", req: 4 }
};

const missionPool = [
    { text: "3 Tane Ev İnşa Et", type: "build", targetType: "house", goal: 3, reward: 100 },
    { text: "20 Buğday Hasat Et", type: "harvest", targetType: "wheat", goal: 20, reward: 150 },
    { text: "5 Un Üret", type: "harvest", targetType: "flour", goal: 5, reward: 200 }
];

/**
 * GİRİŞ VE KAYIT YÖNETİMİ 
 */


function selectAuthMode(mode) {
    currentAuthMode = mode;
    const initialChoice = document.getElementById('auth-initial-choice');
    const formContainer = document.getElementById('auth-form-container');
    const authTitle = document.getElementById('auth-title');
    const mainBtn = document.getElementById('main-auth-btn');
    const cityInput = document.getElementById('city-name');

    // Mod Ayarları
    if (mode === 'register') {
        authTitle.innerText = 'YENİ BAŞKAN KAYDI';
        mainBtn.innerText = 'KAYIT OL VE BAŞLA';
        if (cityInput) cityInput.classList.remove('hidden');
    } else {
        authTitle.innerText = 'TEKRAR HOŞ GELDİN';
        mainBtn.innerText = 'GİRİŞ YAP';
        if (cityInput) cityInput.classList.add('hidden');
    }

    // Ekran Değişimi (Animasyonlu geçiş için CSS ile uyumlu)
    initialChoice.style.display = 'none';
    formContainer.style.display = 'flex';
}

function resetAuthMode() {
    document.getElementById('auth-initial-choice').style.display = 'flex';
    document.getElementById('auth-form-container').style.display = 'none';
    document.getElementById('auth-title').innerText = "CITY WALLET TYCOON";
}

function handleAuth() {
    const pName = document.getElementById("username").value.trim();
    const pass = document.getElementById("password").value.trim();
    const cityInput = document.getElementById("city-name");
    const cName = cityInput ? cityInput.value.trim() : "";

    if (!pName || !pass) {
        alert("Lütfen kullanıcı adı ve şifreyi doldur!");
        return;
    }

    currentUser = pName; // Aktif kullanıcıyı belirle

    if (currentAuthMode === 'register') {
        if (!cName) { alert("Lütfen şehrine bir isim ver!"); return; }
        
        localStorage.setItem(`user_${pName}`, JSON.stringify({ pass: pass, city: cName }));
        game.grids[0].name = cName;
        
        startGame(pName, cName);
        welcomeBonusSequence(pName,true); // Yeni kayıt olana bonus ver
        saveGame(); // İlk kaydı oluştur
        
    } else {
        const storedData = localStorage.getItem(`user_${pName}`);
        if (storedData) {
            const userData = JSON.parse(storedData);
            if (userData.pass === pass) {
                // KAYITLI VERİYİ YÜKLE
                const hasSave = loadGame(pName); 
                game.grids[0].name = userData.city;
                
                startGame(pName, userData.city);
                
                if(!hasSave) {
                    welcomeBonusSequence(pName);
                     // Eğer giriş yaptı ama hiç kaydı yoksa bonus ver
                }
            } else {
                alert("Hatalı şifre!");
            }
        } else {
            alert("Bu kullanıcı henüz kayıtlı değil!");
        }
    }
}

function startGame(pName, cName) {
    const loginPage = document.getElementById("login-page");
    const mainWrapper = document.getElementById("main-wrapper");

    // Görsel geçişi garantiye alalım
    if (loginPage && mainWrapper) {
        loginPage.classList.add("hidden");
        mainWrapper.classList.remove("hidden");
        
        // CSS bazen geç yüklenebilir, o yüzden JS ile de gizleyelim
        loginPage.style.display = "none";
        mainWrapper.style.display = "flex";

        // Oyun verilerini yükle
        const regionTitle = document.getElementById("current-region-name");
        if (regionTitle) regionTitle.innerText = cName;
        
        createGrid(); 
        updateUI();
        updateRegionPanel();
        setInterval(generateOrder, 30000);
        generateRandomMissions();
        
    }
}

// --- SAYFA YÖNETİMİ ---
function showPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    const targetPage = document.getElementById(pageId);
    if(targetPage) targetPage.classList.remove('hidden');
    
    // Sayfa açıldığında içeriği yenile
    if(pageId === 'dashboard') createGrid();
    if(pageId === 'market-page') renderMarket();
    if(pageId === 'storage-page') renderStorage();
    if(pageId === 'orders-page') renderOrders();
    if(pageId === 'missions') renderMissions();
}

// --- UI GÜNCELLEME ---
function updateUI() {
    document.getElementById("money").innerText = game.money;
    document.getElementById("population").innerText = game.population;
    document.getElementById("level-stat").innerText = `⭐ Level ${game.level}`;
    
    let currentLevelMinPop = (game.level - 1) * 100;
    let nextLevelPop = game.level * 100;
    let progress = ((game.population - currentLevelMinPop) / (nextLevelPop - currentLevelMinPop)) * 100;
    
    const xpFill = document.getElementById("xp-fill");
    if(xpFill) xpFill.style.width = progress + "%";

    // Elementlerin varlığını kontrol ederek hata almayı önlüyoruz
    const elements = ["wheat-st", "flour-st", "corn-st", "oil-st", "wheat-seed", "corn-seed"];
    elements.forEach(id => {
        let el = document.getElementById(id);
        if (el) {
            let key = id.split("-")[0];
            el.innerText = id.includes("seed") ? game.seeds[key] : game.storage[key];
        }
    });
}

// --- GÖREV VE SİPARİŞ SİSTEMİ ---
function generateRandomMissions() {
    if (game.missions && game.missions.length > 0) return;
    const shuffled = [...missionPool].sort(() => 0.5 - Math.random());
    game.missions = shuffled.slice(0, 3).map((m, index) => ({ ...m, id: index + 1, completed: false }));
    renderMissions();
    saveGame();
}

function renderMissions() {
    const list = document.getElementById("missionList");
    if (!list) return;
    list.innerHTML = game.missions.map(m => {
        let current = (m.type === "build") ? (game.buildings[m.targetType] || 0) : (game.storage[m.targetType] || 0);
        const isDone = current >= m.goal;
        return `
            <div class="mission-card" style="background: white; border: 2px solid ${isDone ? '#ff7043' : '#ffd54f'}; padding: 15px; margin: 10px; border-radius: 15px; color: #5d4037;">
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div>
                        <h4 style="margin: 0; color: #e64a19;">${m.text}</h4>
                        <small>İlerleme: ${current} / ${m.goal}</small>
                    </div>
                    ${isDone && !m.completed ? 
                        `<button onclick="claimMissionReward(${m.id})">Ödül Al</button>` : 
                        (m.completed ? '✅' : '⏳')}
                </div>
            </div>`;
    }).join('');
}

function claimMissionReward(id) {
    const m = game.missions.find(x => x.id === id);
    if (m && !m.completed) {
        m.completed = true;
        game.money += m.reward;
        showNotification(`🎁 +${m.reward}💰 kazandın!`);
        updateUI(); renderMissions();

    }
    saveGame();
}

function generateOrder() {
    const products = ['wheat', 'corn', 'flour', 'oil'];
    const randomProd = products[Math.floor(Math.random() * products.length)];
    const amount = Math.floor(Math.random() * 4) + 1;
    game.orders.push({ id: Date.now(), product: randomProd, qty: amount, prize: amount * 120 });
    if (document.getElementById("orders-page") && !document.getElementById("orders-page").classList.contains("hidden")) renderOrders();
    showNotification("📦 Yeni bir sipariş geldi!");
    saveGame();
}

function renderOrders() {
    const list = document.getElementById("orderList");
    if (!list) return;
    list.innerHTML = game.orders.map(o => `
        <div style="background: white; border: 2px solid #ffab91; margin: 10px; padding: 15px; border-radius: 15px; color: #5d4037;">
            <p><strong>İstenen:</strong> ${o.qty}x ${translations[o.product]}</p>
            <button onclick="completeOrder(${o.id})">${o.prize}💰 Teslim Et</button>
        </div>
    `).join('');
}

function completeOrder(id) {
    const o = game.orders.find(x => x.id === id);
    if (o && game.storage[o.product] >= o.qty) {
        game.storage[o.product] -= o.qty;
        game.money += o.prize;
        game.orders = game.orders.filter(x => x.id !== id);
        showNotification("✅ Sipariş tamamlandı!");
        updateUI(); renderOrders(); renderMissions();
        saveGame();
    } else {
        showNotification("❌ Yetersiz ürün!");
    }
}

// --- IZGARA VE İNŞAAT ---
function createGrid() {
    const gridDiv = document.getElementById("grid");
    if (!gridDiv) return;
    gridDiv.innerHTML = "";
    const currentData = game.grids[game.currentGridIndex].data;
    
    for (let i = 0; i < 25; i++) {
        let cell = document.createElement("div");
        cell.className = "cell";
        cell.onclick = () => handleCellClick(i, cell);
        if (currentData[i]) {
            renderBuildingInCell(cell, currentData[i].type);
        }
        gridDiv.appendChild(cell);
    }
}

function renderBuildingInCell(cell, type) {
    const config = bStats[type];
    cell.innerHTML = `<span>${config.emoji}</span>`;
    cell.classList.add("built");
}

function prepareBuilding(type) {
    selectedBuilding = type;
    showNotification(`🔨 ${translations[type]} seçildi. Haritaya tıkla!`);
    showPage('dashboard');
}

function handleCellClick(i, cell) {
    let cellData = game.grids[game.currentGridIndex].data[i];
    if (!cellData) {
        placeBuilding(i, cell);
    } else {
        const config = bStats[cellData.type];
        if (config.type === "farm") startFarm(i, cell);
        if (config.type === "fact") startFactory(cellData.type);
    }
}

function placeBuilding(i, cell) {
    const b = bStats[selectedBuilding];
    if (game.money >= b.cost) {
        game.money -= b.cost;
        game.buildings[selectedBuilding]++;
        game.grids[game.currentGridIndex].data[i] = { type: selectedBuilding, status: "idle" };
        
        if (b.type === "res") { game.population += 10; game.grids[game.currentGridIndex].stats.houses++; checkLevelUp();}
        else if (b.type === "farm") { game.grids[game.currentGridIndex].stats.farms++; }
        else if (b.type === "fact") { game.grids[game.currentGridIndex].stats.factories++; }

        renderBuildingInCell(cell, selectedBuilding);
        updateUI();
        renderMissions();
        updateRegionPanel();
        triggerAssistantReaction(selectedBuilding);
        saveGame();
    } else {
        showNotification("❌ Yetersiz Wallet!");
    }
}

// --- ÜRETİM ---
function startFarm(i, cell) {
    let data = game.grids[game.currentGridIndex].data[i];
    let config = bStats[data.type];
    if (game.seeds[config.seed] > 0 && data.status === "idle") {
        game.seeds[config.seed]--;
        data.status = "growing";
        let time = config.time;
        let timer = document.createElement("div");
        timer.className = "timer-label";
        cell.appendChild(timer);
        saveGame();
        
        let interval = setInterval(() => {
            time--;
            timer.innerText = time + "s";
            if (time <= 0) {
                clearInterval(interval);
                timer.remove();
                data.status = "idle";
                game.storage[config.seed] += 10;
                showNotification(`🌾 10 ${translations[config.seed]} hasat edildi!`);
                updateUI(); renderMissions();
                saveGame();
            }
        }, 1000);
    } else if (data.status === "idle") {
        showNotification("🚫 Tohumun bitmiş!");
    }
}

function startFactory(type) {
    const config = bStats[type];
    if (game.storage[config.in] >= config.req) {
        game.storage[config.in] -= config.req;
        showNotification(`${translations[type]} çalışıyor...`);
        setTimeout(() => {
            game.storage[config.out] += 1;
            showNotification(`✅ 1 ${translations[config.out]} üretildi!`);
            updateUI(); renderMissions();
        }, 5000);
    } else {
        showNotification(`❌ ${config.req} ${translations[config.in]} gerekli!`);
    }
}
// --- MARKET ---
function renderMarket() {
    const list = document.getElementById("market-list");
    if (!list) return;
    const items = [
        { id: 'wheat', name: 'Buğday Tohumu', price: 10, icon: '🌱' },
        { id: 'corn', name: 'Mısır Tohumu', price: 25, icon: '🌽' }
    ];
    list.innerHTML = items.map(item => `
        <div class="item-card">
            <span>${item.icon} ${item.name}</span>
            <button onclick="buySeed('${item.id}')">${item.price}💰 Satın Al</button>
        </div>
    `).join('');
}

function renderStorage() {
    const harvestList = document.getElementById("storage-list"); // Sol taraf
    const seedList = document.getElementById("seed-list");       // Sağ taraf
    
    if (!harvestList || !seedList) return;

    // 1. Hasat Edilen Ürünleri Doldur
    let harvestHtml = "";
    for (let key in game.storage) {
        harvestHtml += `<div class="item-card">📦 ${translations[key]}: <strong>${game.storage[key]}</strong></div>`;
    }
    harvestList.innerHTML = harvestHtml;

    // 2. Tohum Envanterini Doldur
    let seedHtml = "";
    for (let key in game.seeds) {
        seedHtml += `<div class="item-card">🌱 ${translations[key]} Tohumu: <strong>${game.seeds[key]}</strong></div>`;
    }
    seedList.innerHTML = seedHtml;
}
// --- BÖLGE YÖNETİMİ ---
function switchGrid(index) {
    // 1. İndeks kontrolü (Hata almamak için)
    if (!game.grids[index]) return;

    game.currentGridIndex = index;
    const target = game.grids[index];

    // 2. Bölge İsmi Güncelleme
    const regionTitle = document.getElementById("current-region-name");
    if (regionTitle) {
        regionTitle.innerText = target.name || `${index + 1}. Bölge`;
    }
    
    // 3. Panel İstatistiklerini Güncelle (target.stats içinden alır)
    const h = document.getElementById("h");
    const t = document.getElementById("t");
    const f = document.getElementById("f");
    
    if(h) h.innerText = target.stats.houses || 0;
    if(t) t.innerText = target.stats.farms || 0;
    if(f) f.innerText = target.stats.factories || 0;
    
    // 4. UI ve Haritayı Yenile
    updateRegionPanel(); // Menüdeki "📍" işaretini taşır
    createGrid();        // Seçilen bölgenin haritasını çizer
    showPage('dashboard'); // Kullanıcıyı harita sayfasına yönlendirir
}

function updateRegionPanel() {
    const list = document.getElementById("region-list");
    if (!list) return;
    list.innerHTML = "";
    game.grids.forEach((grid, i) => {
        const a = document.createElement("a");
        a.href = "javascript:void(0)";
        
        const status = (i === game.currentGridIndex) ? "📍 " : "🗺️ ";
        a.innerText = status + (grid.name || `Bölge ${i + 1}`);
        
        a.onclick = () => {
            switchGrid(i);
            showNotification(`${grid.name} bölgesine geçiş yapıldı.`);
        };
        list.appendChild(a);
    });
    // 2. Araya bir ayırıcı çizgi ekle
    const hr = document.createElement("hr");
    hr.style.border = "0.5px solid #eee";
    list.appendChild(hr);

    // 3. "Yeni Bölge Satın Al" Butonunu Ekle
    const buyBtn = document.createElement("a");
    buyBtn.href = "javascript:void(0)";
    buyBtn.style.color = "#2ecc71";
    buyBtn.style.fontWeight = "bold";
    buyBtn.innerText = `➕ Yeni Bölge Al (${game.grids.length * 1000}💰)`;
    
    buyBtn.onclick = (e) => {
        e.stopPropagation(); // Dropdown'ın hemen kapanmasını önlemek için
        buyNewRegion();
    };
    list.appendChild(buyBtn);

}

function buySeed(type) {
    const price = type === 'wheat' ? 10 : 25;
    if (game.money >= price) {
        game.money -= price;
        game.seeds[type]++;
        showNotification(`🌱 ${translations[type]} tohumu alındı.`);
        updateUI();
        saveGame();
    }
}
function welcomeBonusSequence(playerName) {
    const char = document.getElementById('assistant-char');
    const bubble = document.getElementById('speech-bubble');
    

    // 1. Bildirim panelindeki eski "Hoş geldin" loglarını temizle
    const logContent = document.getElementById('notification-content');
    if (!char || !bubble) return;
    char.classList.remove('jump');
    bubble.style.display="none";
    bubble.innerText="";
    void char.offsetWidth;
    if (logContent) {
        logContent.innerHTML = '<div class="empty-msg">Yeni haber bekleniyor...</div>';
    }



    // 3. İsme özel mesaj ve ödül
    char.classList.add('jump');
    bubble.textContent = `Hoş geldin ${playerName}! Geldiğin için sana 50💰 ödül verdim!`;
    bubble.style.display = "block";

    // 4. Parayı ekle (Ekrana yansıt)
    game.money+=50;
    updateUI();
    saveGame();

    // 5. 4 saniye sonra her şeyi normale döndür
    setTimeout(() => {
        bubble.style.display = "none";
        char.classList.remove('jump');
        bubble.innerText="";
    }, 4000);
    
}
// LEVEL Atlama
function checkLevelUp() {
    // Örnek: Her 100 nüfus bir seviye (Level 1: 0, Level 2: 100, Level 3: 200...)
    let newLevel = Math.floor(game.population / 100) + 1;

    if (newLevel > game.level) {
        game.level = newLevel;
        
        
        game.money += game.level * 50; 
        
        showNotification(`🎉 TEBRİKLER! Seviye ${game.level} oldun!`);
        
        
        const levelStat = document.getElementById("level-stat");
        levelStat.style.color = "#f44336";
        setTimeout(() => levelStat.style.color = "", 2000);
        
        updateUI();
    }
}
// Yeni Bölge Alma
function buyNewRegion() {
    const cost = game.grids.length * 1000; 
    const reqLevel = game.grids.length * 2;

    if (game.level < reqLevel) {
        showNotification(`🚫 Bu bölge için en az Level ${reqLevel} olmalısın!`);
        return;
    }

    if (game.money >= cost) {
        game.money -= cost;
        
        const newIndex = game.grids.length; 
        const newRegionName = `Bölge ${newIndex + 1}`;
        
        game.grids.push({
            name: newRegionName,
            data: Array(25).fill(null),
            stats: { houses: 0, farms: 0, factories: 0 }
        });

        showNotification(`🎊 ${newRegionName} satın alındı!`);
        
        updateUI();
        updateRegionPanel(); 
        
        
        switchGrid(newIndex); 
        saveGame();
        
    } else {
        showNotification(`❌ Yetersiz Wallet! ${cost}💰 gerekiyor.`);
    }
}
function triggerAssistantReaction(buildingType) {
    const char = document.getElementById('assistant-char');
    const bubble = document.getElementById('speech-bubble');
    
    if (!char || !bubble) return;

    
    char.classList.remove('jump');
    void char.offsetWidth; 

    // Mesajlar
    const messages = [
        `Harika! Güzel bir ${translations[buildingType]} inşa ettin!`,
        `Şehrimiz büyüyor, ${translations[buildingType]} çok yakıştı!`,
        `Yeni bir ${translations[buildingType]} mi? Sen gerçek bir başkansın!`,
        `Vay canına! Bu ${translations[buildingType]} çok havalı duruyor!`
    ];

    const randomMsg = messages[Math.floor(Math.random() * messages.length)];
    
    // Uygula
    bubble.textContent = randomMsg;
    bubble.style.display = "block";
    char.classList.add('jump');

    // 3 saniye sonra baloncuk kapansın, karakter dursun
    setTimeout(() => {
        bubble.style.display = "none";
        bubble.innerText = "";
        char.classList.remove('jump');
    }, 3000);
}
function showNotification(mesaj) {
    const content = document.getElementById("notification-content");
    if(!content) return;

    // İlk haber geldiğinde "Yeni haber bekleniyor" yazısını siler
    const emptyMsg = content.querySelector('.empty-msg');
    if(emptyMsg) emptyMsg.remove();

    const log = document.createElement("div");
    log.className = "log-item";
    
    const d = new Date();
    const zaman = `${d.getHours()}:${d.getMinutes().toString().padStart(2, '0')}`;
    
    log.innerHTML = `<small style="color: #ce93d8;">[${zaman}]</small> ${mesaj}`;
    
    // Yeni haberi en başa ekle 
    content.prepend(log);

    // Panelde çok fazla haber birikmesini önlemek için (Max 15 haber)
    if(content.children.length > 15) {
        content.lastElementChild.remove();
    }
}
function saveGame() {
    if (!currentUser) return;
    // Tek bir standart anahtar kullanıyoruz: user_save_KullanıcıAdı
    localStorage.setItem(`user_save_${currentUser}`, JSON.stringify(game));
    console.log("Oyun kaydedildi: ", currentUser);
}

function loadGame(pName) {
    const savedData = localStorage.getItem(`user_save_${pName}`);
    if (savedData) {
        game = JSON.parse(savedData);
        return true;
    }
    return false;
}

// --- BAŞLANGIÇ ---
window.onload = () => {
    // Sayfa ilk açıldığında sadece genel UI'ı göster
    updateUI(); 
    
    // Eğer birisi giriş yapmışsa (sayfa yenilendiğinde currentUser hala duruyorsa)
    if (currentUser) {
        loadGame(currentUser);
        createGrid();
        updateRegionPanel();
    }

    
    // İlk siparişi 5 saniye sonra gönder (Oyuncu başlar başlamaz gelsin)
    setTimeout(() => {
        if (currentUser && game.orders.length === 0) {
            generateOrder();
        }
    }, 5000);
};