/**
 * app.js - SOS Colombia Terremoto (Python Flask API Client)
 * Cliente de JavaScript para interactuar con el backend Python REST API.
 */

let map = null;
let mapMarkers = [];
let currentFilterType = 'all';
let currentSearchTerm = '';
let currentDept = 'all';
let allPersonsCache = [];
let allSheltersCache = [];

document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupFormHandlers();
  setupSearchAndFilters();
  setupCsvImport();
  loadPersons();
  loadShelters();
  updateStats();
});

/* ==========================================================================
   NAVEGACIÓN POR PESTAÑAS Y MODALES
   ========================================================================== */
const ROUTE_MAP = {
  'tab-search': '/buscar',
  'tab-safe': '/estoy-bien',
  'tab-report': '/reportar-desaparecido',
  'tab-map': '/mapa'
};

const PATH_TO_TAB = {
  '/': 'tab-search',
  '/buscar': 'tab-search',
  '/estoy-bien': 'tab-safe',
  '/reportar-desaparecido': 'tab-report',
  '/mapa': 'tab-map'
};

function setupNavigation() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      switchTab(tabId, true);
    });
  });

  // Manejar cambio de URL o botones Atrás/Adelante del navegador
  window.addEventListener('popstate', () => {
    const path = window.location.pathname;
    const tabId = PATH_TO_TAB[path] || 'tab-search';
    switchTab(tabId, false);
  });

  // Abrir la pestaña correspondiente al cargar la página
  const initialPath = window.location.pathname;
  const initialTab = PATH_TO_TAB[initialPath] || 'tab-search';
  switchTab(initialTab, false);

  const personModal = document.getElementById('personModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', () => {
      personModal.classList.remove('active');
    });
  }
  if (personModal) {
    personModal.addEventListener('click', (e) => {
      if (e.target === personModal) personModal.classList.remove('active');
    });
  }
}

function switchTab(tabId, updateUrl = true) {
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
  });

  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === tabId);
  });

  if (updateUrl && ROUTE_MAP[tabId]) {
    window.history.pushState({ tabId }, '', ROUTE_MAP[tabId]);
  }

  if (tabId === 'tab-map') {
    setTimeout(() => {
      initMap();
    }, 100);
  }
}

/* ==========================================================================
   INTERACCIÓN CON API PYTHON / REST ENDPOINTS
   ========================================================================== */
async function loadPersons() {
  const container = document.getElementById('personsGrid');
  if (!container) return;

  try {
    const url = `/api/persons?q=${encodeURIComponent(currentSearchTerm)}&type=${encodeURIComponent(currentFilterType)}&department=${encodeURIComponent(currentDept)}`;
    const res = await fetch(url);
    const persons = await res.json();
    allPersonsCache = persons;

    if (!persons || persons.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-color);">
          <i class="fa-solid fa-folder-open" style="font-size: 3rem; color: var(--text-dim); margin-bottom: 12px;"></i>
          <h3>No se encontraron registros en el servidor Python</h3>
          <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 6px;">Intenta cambiar los filtros o realizar una nueva búsqueda.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = persons.map(p => createPersonCardHTML(p)).join('');
  } catch (err) {
    console.error('Error cargando personas:', err);
    container.innerHTML = `<div style="grid-column: 1/-1; color: var(--accent-red); text-align: center;">Error de comunicación con el servidor Python.</div>`;
  }
}

function createPersonCardHTML(p) {
  let badgeClass = 'badge-missing';
  if (p.type === 'safe') badgeClass = 'badge-safe';
  if (p.type === 'rescue') badgeClass = 'badge-rescue';
  if (p.type === 'injured') badgeClass = 'badge-injured';

  const defaultPhoto = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80';
  const photoUrl = p.photo || defaultPhoto;

  const timeAgo = formatTimeAgo(p.created_at);
  const encodedMsg = encodeURIComponent(`Hola, vi tu reporte en SOS Colombia sobre ${p.full_name}. Quisiera información.`);
  const waUrl = `https://wa.me/${(p.contact_phone || '').replace(/[^0-9]/g, '')}?text=${encodedMsg}`;

  return `
    <div class="person-card">
      <div class="person-card-header">
        <img src="${photoUrl}" alt="${p.full_name}" class="avatar-img" onerror="this.src='${defaultPhoto}'">
        <div class="person-meta">
          <h3>${p.full_name}</h3>
          ${p.document_id ? `<span class="doc-tag"><i class="fa-solid fa-id-card"></i> C.C. ${p.document_id}</span>` : ''}
          <div><span class="badge ${badgeClass}">${p.status_text || p.type}</span></div>
        </div>
      </div>

      <div class="info-list">
        <div class="info-item">
          <i class="fa-solid fa-location-dot"></i>
          <span><strong>Ubicación:</strong> ${p.last_location}, ${p.city} (${p.department})</span>
        </div>
        ${p.age ? `
        <div class="info-item">
          <i class="fa-solid fa-user"></i>
          <span><strong>Edad:</strong> ${p.age} años</span>
        </div>` : ''}
        <div class="info-item">
          <i class="fa-solid fa-clock"></i>
          <span><strong>Actualizado:</strong> ${timeAgo}</span>
        </div>
      </div>

      <div class="person-card-footer">
        <button class="btn btn-secondary" onclick="openPersonModal('${p.id}')">
          <i class="fa-solid fa-circle-info"></i> Detalles
        </button>
        ${p.contact_phone ? `
        <a href="${waUrl}" target="_blank" class="btn btn-success">
          <i class="fa-brands fa-whatsapp"></i> Contactar
        </a>` : ''}
      </div>
    </div>
  `;
}

async function openPersonModal(personId) {
  try {
    const res = await fetch(`/api/persons/${personId}`);
    const p = await res.json();
    if (!p || p.error) return;

    const modalBody = document.getElementById('modalBody');
    const defaultPhoto = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80';
    const photoUrl = p.photo || defaultPhoto;

    modalBody.innerHTML = `
      <div style="display: flex; gap: 16px; align-items: center; margin-bottom: 20px;">
        <img src="${photoUrl}" style="width: 90px; height: 90px; border-radius: var(--radius-md); object-fit: cover; border: 2px solid var(--border-color);" onerror="this.src='${defaultPhoto}'">
        <div>
          <h2 style="font-family: var(--font-heading); font-size: 1.5rem;">${p.full_name}</h2>
          <p style="color: var(--text-muted); font-size: 0.9rem;">Documento: ${p.document_id || 'No especificado'}</p>
          <span class="badge ${p.type === 'safe' ? 'badge-safe' : p.type === 'rescue' ? 'badge-rescue' : 'badge-missing'}" style="margin-top: 6px;">${p.status_text}</span>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 10px; background: var(--bg-dark); padding: 16px; border-radius: var(--radius-md); font-size: 0.9rem; margin-bottom: 20px;">
        <div><strong>Última ubicación conocida:</strong> ${p.last_location}, ${p.city} (${p.department})</div>
        <div><strong>Contacto familiar:</strong> ${p.contact_name || 'No registrado'}</div>
        <div><strong>Teléfono:</strong> ${p.contact_phone || 'No registrado'}</div>
        ${p.description ? `<div><strong>Descripción / Rasgos:</strong> ${p.description}</div>` : ''}
        ${p.medical_notes ? `<div style="color: #f87171;"><strong>Notas Médicas:</strong> ${p.medical_notes}</div>` : ''}
        <div><strong>Fecha de reporte en Python:</strong> ${new Date(p.created_at).toLocaleString('es-CO')}</div>
      </div>

      <div style="display: flex; gap: 10px; justify-content: flex-end;">
        ${p.contact_phone ? `
          <a href="tel:${p.contact_phone}" class="btn btn-primary">
            <i class="fa-solid fa-phone"></i> Llamar
          </a>
        ` : ''}
        <button class="btn btn-secondary" onclick="document.getElementById('personModal').classList.remove('active');">Cerrar</button>
      </div>
    `;

    document.getElementById('personModal').classList.add('active');
  } catch (e) {
    showToast('Error al obtener detalle del registro.', 'warning');
  }
}

async function loadShelters() {
  const container = document.getElementById('sheltersGrid');
  if (!container) return;

  try {
    const res = await fetch('/api/shelters');
    const shelters = await res.json();
    allSheltersCache = shelters;

    container.innerHTML = shelters.map(s => `
      <div class="person-card">
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <h3 style="font-family: var(--font-heading); font-size: 1.15rem; color: var(--accent-blue);">${s.name}</h3>
          <span class="badge badge-safe">${s.status}</span>
        </div>

        <div class="info-list" style="margin-top: 10px;">
          <div class="info-item">
            <i class="fa-solid fa-location-dot"></i>
            <span>${s.address}, ${s.city} (${s.department})</span>
          </div>
          <div class="info-item">
            <i class="fa-solid fa-users"></i>
            <span><strong>Capacidad:</strong> ${s.occupied} de ${s.capacity} cupos ocupados</span>
          </div>
          <div class="info-item">
            <i class="fa-solid fa-phone"></i>
            <span><strong>Contacto:</strong> ${s.contact_phone}</span>
          </div>
        </div>

        <div style="margin-top: 10px;">
          <strong style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Servicios Disponibles:</strong>
          <p style="font-size: 0.85rem; color: var(--text-main); margin-top: 4px;">${s.services}</p>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Error al cargar albergues:', err);
  }
}

async function updateStats() {
  try {
    const res = await fetch('/api/stats');
    const stats = await res.json();

    document.getElementById('statMissingCount').textContent = stats.missing;
    document.getElementById('statSafeCount').textContent = stats.safe;
    document.getElementById('statRescueCount').textContent = stats.rescue;
  } catch (e) {
    console.error('Error stats:', e);
  }
}

/* ==========================================================================
   FILTROS Y FORMULARIOS
   ========================================================================== */
function setupSearchAndFilters() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    let timeout = null;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentSearchTerm = e.target.value;
        loadPersons();
      }, 250);
    });
  }

  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilterType = btn.getAttribute('data-filter');
      loadPersons();
    });
  });

  const deptSelect = document.getElementById('deptSelect');
  if (deptSelect) {
    deptSelect.addEventListener('change', (e) => {
      currentDept = e.target.value;
      loadPersons();
    });
  }
}

function setupCsvImport() {
  const btnImportCSV = document.getElementById('btnImportCSV');
  const inputCsvImport = document.getElementById('inputCsvImport');

  if (btnImportCSV && inputCsvImport) {
    btnImportCSV.addEventListener('click', () => {
      inputCsvImport.click();
    });

    inputCsvImport.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      showToast('Procesando e importando lista masiva de personas en el servidor Python...', 'info');

      const formData = new FormData();
      formData.append('file', file);

      try {
        const res = await fetch('/api/import/csv', {
          method: 'POST',
          body: formData
        });
        const result = await res.json();

        if (result.success) {
          showToast(`¡Éxito! ${result.message}`, 'success');
          updateStats();
          loadPersons();
        } else {
          showToast(result.error || 'Error al importar archivo CSV.', 'warning');
        }
      } catch (err) {
        showToast('Error de red al importar lista CSV.', 'warning');
      }

      inputCsvImport.value = '';
    });
  }
}

function setupFormHandlers() {
  // Previsualizar nombre de imagen al subir
  const photoFile = document.getElementById('missingPhotoFile');
  if (photoFile) {
    photoFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        document.getElementById('photoDropArea').innerHTML = `
          <i class="fa-solid fa-file-image" style="font-size: 2rem; color: var(--accent-green);"></i>
          <span>${file.name}</span>
        `;
      }
    });
  }

  // Captura de GPS
  const btnGetLocation = document.getElementById('btnGetLocation');
  if (btnGetLocation) {
    btnGetLocation.addEventListener('click', () => {
      if (navigator.geolocation) {
        showToast('Obteniendo coordenadas GPS...', 'info');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude.toFixed(5);
            const lng = pos.coords.longitude.toFixed(5);
            document.getElementById('safeCoords').value = `${lat}, ${lng}`;
            showToast('¡GPS capturado!', 'success');
          },
          () => showToast('No se pudo acceder al GPS automáticamente.', 'warning')
        );
      }
    });
  }

  // Form 1: Desaparecido (Simplificado con Foto Opcional)
  const formMissing = document.getElementById('formReportMissing');
  if (formMissing) {
    formMissing.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const cityLoc = document.getElementById('missingCity').value.trim();
      const formData = new FormData();
      formData.append('fullName', document.getElementById('missingName').value.trim());
      formData.append('city', cityLoc.split(',')[0] || cityLoc);
      formData.append('department', 'Colombia');
      formData.append('type', 'missing');
      formData.append('statusText', 'Desaparecido');
      formData.append('lastLocation', cityLoc);
      formData.append('description', document.getElementById('missingDesc') ? document.getElementById('missingDesc').value.trim() : '');
      formData.append('contactName', 'Familiar que busca');
      formData.append('contactPhone', document.getElementById('missingContactPhone').value.trim());

      const photoInput = document.getElementById('missingPhotoFile');
      if (photoInput && photoInput.files[0]) {
        formData.append('photo_file', photoInput.files[0]);
      }

      try {
        const res = await fetch('/api/persons', {
          method: 'POST',
          body: formData
        });
        const result = await res.json();
        if (result.success) {
          formMissing.reset();
          showToast('¡Registro de búsqueda publicado exitosamente!', 'success');
          updateStats();
          loadPersons();
          switchTab('tab-search');
        } else {
          showToast(result.error || 'Error al guardar.', 'warning');
        }
      } catch (err) {
        showToast('Error de red al conectar con el servidor.', 'warning');
      }
    });
  }

  // Form 2: Estoy Bien (Simplificado con Foto Opcional)
  const formSafe = document.getElementById('formReportSafe');
  if (formSafe) {
    formSafe.addEventListener('submit', async (e) => {
      e.preventDefault();

      const locInput = document.getElementById('safeLocation').value.trim();
      const coordsStr = document.getElementById('safeCoords').value;
      let lat = null, lng = null;
      if (coordsStr.includes(',')) {
        const parts = coordsStr.split(',');
        lat = parseFloat(parts[0]);
        lng = parseFloat(parts[1]);
      }

      const formData = new FormData();
      formData.append('fullName', document.getElementById('safeName').value.trim());
      formData.append('type', 'safe');
      formData.append('statusText', 'A salvo');
      formData.append('city', locInput.split(',')[0] || 'Zona afectada');
      formData.append('department', 'Colombia');
      formData.append('lastLocation', locInput);
      formData.append('contactPhone', document.getElementById('safePhone').value.trim());
      formData.append('contactName', document.getElementById('safeName').value.trim());
      if (lat) formData.append('lat', lat);
      if (lng) formData.append('lng', lng);

      const safePhotoInput = document.getElementById('safePhotoFile');
      if (safePhotoInput && safePhotoInput.files[0]) {
        formData.append('photo_file', safePhotoInput.files[0]);
      }

      try {
        const res = await fetch('/api/persons', {
          method: 'POST',
          body: formData
        });
        const result = await res.json();
        if (result.success) {
          formSafe.reset();
          showToast('¡Tu reporte "Estoy Bien" ha sido publicado!', 'success');
          updateStats();
          loadPersons();
          switchTab('tab-search');
        }
      } catch (err) {
        showToast('Error al conectar con el servidor.', 'warning');
      }
    });
  }
}

/* ==========================================================================
   MAPA LEAFLET
   ========================================================================== */
function initMap() {
  if (map) {
    map.invalidateSize();
    return;
  }

  map = L.map('map').setView([4.5422, -75.6664], 10);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19
  }).addTo(map);

  renderMapMarkers('all');
}

function renderMapMarkers(filterType = 'all') {
  if (!map) return;

  mapMarkers.forEach(m => map.removeLayer(m));
  mapMarkers = [];

  allPersonsCache.forEach(p => {
    if (!p.lat || !p.lng) return;
    if (filterType !== 'all' && filterType !== 'shelter' && p.type !== filterType) return;
    if (filterType === 'shelter') return;

    let color = '#f59e0b';
    if (p.type === 'safe') color = '#10b981';
    if (p.type === 'rescue') color = '#ef4444';
    if (p.type === 'injured') color = '#3b82f6';

    const icon = L.divIcon({
      className: 'custom-map-pin',
      html: `<div style="background-color: ${color}; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 10px ${color};"></div>`,
      iconSize: [16, 16]
    });

    const m = L.marker([p.lat, p.lng], { icon: icon }).addTo(map);
    m.bindPopup(`
      <div style="color: #111;">
        <h4>${p.full_name}</h4>
        <b style="color: ${color}">${p.status_text}</b>
        <p>${p.last_location}, ${p.city}</p>
        <button onclick="openPersonModal('${p.id}')" style="background:#333;color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;">Ficha</button>
      </div>
    `);
    mapMarkers.push(m);
  });

  if (filterType === 'all' || filterType === 'shelter') {
    allSheltersCache.forEach(s => {
      if (!s.lat || !s.lng) return;
      const icon = L.divIcon({
        className: 'shelter-pin',
        html: `<div style="background:#3b82f6;width:20px;height:20px;border-radius:4px;border:2px solid #fff;color:#fff;display:flex;align-items:center;justify-content:center;font-size:10px;"><i class="fa-solid fa-hospital"></i></div>`,
        iconSize: [20, 20]
      });
      const m = L.marker([s.lat, s.lng], { icon: icon }).addTo(map);
      m.bindPopup(`
        <div style="color: #111;">
          <h4 style="color:#1d4ed8">${s.name}</h4>
          <p>Cupos: ${s.occupied} / ${s.capacity}</p>
          <p>${s.address}, ${s.city}</p>
        </div>
      `);
      mapMarkers.push(m);
    });
  }
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'warning') icon = 'fa-triangle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon}" style="font-size: 1.2rem; color: var(--accent-red);"></i>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 4000);
}

function formatTimeAgo(isoDate) {
  if (!isoDate) return 'Recientemente';
  const diff = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Hace un momento';
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Hace ${hours} hr${hours > 1 ? 's' : ''}`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} día${days > 1 ? 's' : ''}`;
}
