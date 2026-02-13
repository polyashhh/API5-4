let locationData = { lat: null, lng: null, mocked: false };
let db = null;
document.addEventListener('DOMContentLoaded',() =>{
    initIndexedDB();
    loadLocalStorage();
    setupEvents();
});
function setupEvents(){
    document.getElementById('getLocationBtn').addEventListener('click', getLocation);
    document.getElementById('mockLocationBtn').addEventListener('click', mockLocation);
    document.getElementById('saveToLocalBtn').addEventListener('click', saveLocal);
    document.getElementById('clearLocalBtn').addEventListener('click', clearLocal);
    document.getElementById('saveToIndexedDBBtn').addEventListener('click', saveDB);
    document.getElementById('clearIndexedDBBtn').addEventListener('click', clearDB);
    document.getElementById('commentInput').addEventListener('input', updateButtons);
    document.getElementById('commentInputDB').addEventListener('input', updateButtons);
}
function getLocation(){
    if(!navigator.geolocation)return alert('Геолокация не поддерживается');
    document.getElementById('locationStatus').textContent = 'Определение';
    navigator.geolocation.getCurrentPosition(
        (pos) =>{
            locationData ={
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                mocked: false
            };
            updateDisplay();
            updateButtons();
            document.getElementById('locationStatus').textContent = 'Успешно';
        },
        (err) =>{
            document.getElementById('locationStatus').textContent = 'Ошибка';
            if (confirm('Использовать тестовые координаты?')) mockLocation();
        }
    );
}
function mockLocation(){
    locationData = { lat: 55.7558, lng: 37.6173, mocked: true };
    updateDisplay();
    updateButtons();
    document.getElementById('locationStatus').textContent = 'Тестовые';
}
function updateDisplay(){
    if (locationData.lat){
        document.getElementById('latitude').textContent = locationData.lat.toFixed(6);
        document.getElementById('longitude').textContent = locationData.lng.toFixed(6);
    }
}
function updateButtons(){
    const hasLocation = !!locationData.lat;
    const localComment = document.getElementById('commentInput').value.trim();
    const dbComment = document.getElementById('commentInputDB').value.trim();
    document.getElementById('saveToLocalBtn').disabled = !(hasLocation && localComment);
    document.getElementById('saveToIndexedDBBtn').disabled = !(hasLocation && dbComment);
}
function saveLocal(){
    const comment = document.getElementById('commentInput').value.trim();
    if(!comment || !locationData.lat) return;
    const data = JSON.parse(localStorage.getItem('geoData') || '[]');
    data.unshift({
        id: Date.now(),
        comment: comment,
        lat: locationData.lat,
        lng: locationData.lng,
        time: new Date().toLocaleString(),
        mocked: locationData.mocked
    });
    localStorage.setItem('geoData', JSON.stringify(data));
    loadLocalStorage();
    document.getElementById('commentInput').value = '';
    updateButtons();
}
function loadLocalStorage(){
    const data = JSON.parse(localStorage.getItem('geoData') || '[]');
    const container = document.getElementById('localStorageData');
    if(!data.length){
        container.innerHTML = '<p>Нет данных</p>';
        return;
    }
    container.innerHTML = data.map(item => `
        <div class="data-item">
            <div class="comment">${item.comment}</div>
            <div class="coords">${item.lat.toFixed(6)}, ${item.lng.toFixed(6)} ${item.mocked ? '(тест)' : ''}</div>
            <div class="time">${item.time}</div>
        </div>
    `).join('');
}
function clearLocal(){
    if (confirm('Очистить LocalStorage?')){
        localStorage.removeItem('geoData');
        loadLocalStorage();
    }
}
function initIndexedDB(){
    if (!window.indexedDB) return;
    const request = indexedDB.open('GeoDB', 1);
    request.onerror = () => console.log('Ошибка IndexedDB');
    request.onsuccess = (e) => {
        db = e.target.result;
        loadIndexedDB();
    };
    request.onupgradeneeded = (e) =>{
        const db = e.target.result;
        if (!db.objectStoreNames.contains('locations')) {
            const store = db.createObjectStore('locations', { keyPath: 'id', autoIncrement: true });
            store.createIndex('time', 'time', { unique: false });
        }
    };
}
function saveDB(){
    const comment = document.getElementById('commentInputDB').value.trim();
    if(!comment || !locationData.lat || !db) return;
    const tx = db.transaction(['locations'], 'readwrite');
    const store = tx.objectStore('locations');
    const item ={
        comment: comment,
        lat: locationData.lat,
        lng: locationData.lng,
        time: new Date().toLocaleString(),
        createdAt: new Date().toISOString(),
        mocked: locationData.mocked
    };
    store.add(item);
    tx.oncomplete = () =>{
        loadIndexedDB();
        document.getElementById('commentInputDB').value = '';
        updateButtons();
    };
    tx.onerror = () => alert('Ошибка сохранения');
}
function loadIndexedDB(){
    if (!db) return;
    const tx = db.transaction(['locations'], 'readonly');
    const store = tx.objectStore('locations');
    const request = store.getAll();
    request.onsuccess = (e) =>{
        const data = e.target.result.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
        const container = document.getElementById('indexedDBData');
        if(!data.length){
            container.innerHTML = '<p>Нет данных</p>';
            return;
        }
        container.innerHTML = data.map(item => `
            <div class="data-item">
                <div class="comment">${item.comment}</div>
                <div class="coords">${item.lat.toFixed(6)}, ${item.lng.toFixed(6)} ${item.mocked ? '(тест)' : ''}</div>
                <div class="time">${item.time}</div>
            </div>
        `).join('');
    };
}
function clearDB(){
    if(!db || !confirm('Очистить IndexedDB?')) return;
    const tx = db.transaction(['locations'], 'readwrite');
    const store = tx.objectStore('locations');
    store.clear();
    tx.oncomplete = () => loadIndexedDB();
    tx.onerror = () => alert('Ошибка очистки');
}