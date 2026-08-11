/**
 * app.js - SOS Colombia Terremoto
 * Lógica de UI, controladores de eventos, integración de mapas y filtrado en tiempo real.
 */

// Variables globales de la app
let map = null;
let mapMarkers = [];
let currentFilterType = 'all';
let currentSearchTerm = '';
let currentDept = 'all';
let currentPhotoDataUrl = '';

// Inicializar la aplicación al cargar el DOM
document.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupFormHandlers();
  setupSearchAndFilters();
  setupExport();
  renderPersonsList();
  renderSheltersList();
  updateStats();
});

/* ==========================================================================
   NAVEGACIÓN POR PESTAÑAS Y MODALES
   ========================================================================== */
function setupNavigation() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      switchTab(tabId);
    });
  });

  // Modal handlers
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

function switchTab(tabId) {
  // Actualizar botones
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
  });

  // Actualizar contenido
  document.querySelectorAll('.tab-content').forEach(c => {
    c.classList.toggle('active', c.id === tabId);
  });

  // Si se cambia a la pestaña del mapa, inicializar o refrescar Leaflet
  if (tabId === 'tab-map') {
    setTimeout(() => {
      initMap();
    }, 100);
  }
}

/* ==========================================================================
   GESTIÓN Y RENDERIZADO DE PERSONAS
   ========================================================================== */
function renderPersonsList() {
  const container = document.getElementById('personsGrid');
  if (!container) return;

  const persons = getAllPersons();

  // Filtrado
  const filtered = persons.filter(p => {
    // Filtro por tipo/estado
    if (currentFilterType !== 'all' && p.type !== currentFilterType) return false;
    
    // Filtro por departamento
    if (currentDept !== 'all' && p.department !== currentDept) return false;

    // Filtro por término de búsqueda (Nombre, documento, ciudad, ubicación)
    if (currentSearchTerm.trim() !== '') {
      const term = currentSearchTerm.toLowerCase();
      const name = (p.fullName || '').toLowerCase();
      const doc = (p.documentId || '').toLowerCase();
      const city = (p.city || '').toLowerCase();
      const loc = (p.lastLocation || '').toLowerCase();
      return name.includes(term) || doc.includes(term) || city.includes(term) || loc.includes(term);
    }

    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 48px; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border-color);">
        <i class="fa-solid fa-folder-open" style="font-size: 3rem; color: var(--text-dim); margin-bottom: 12px;"></i>
        <h3>No se encontraron personas con los criterios seleccionados</h3>
        <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 6px;">Prueba ajustando los filtros de búsqueda o registra una nueva persona.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(p => createPersonCardHTML(p)).join('');
}

function createPersonCardHTML(p) {
  let badgeClass = 'badge-missing';
  if (p.type === 'safe') badgeClass = 'badge-safe';
  if (p.type === 'rescue') badgeClass = 'badge-rescue';
  if (p.type === 'injured') badgeClass = 'badge-injured';

  const defaultPhoto = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80';
  const photoUrl = p.photo || defaultPhoto;

  const timeAgo = formatTimeAgo(p.updatedAt);
  const encodedMsg = encodeURIComponent(`Hola, vi tu reporte en SOS Colombia sobre ${p.fullName}. Quisiera información.`);
  const waUrl = `https://wa.me/${(p.contactPhone || '').replace(/[^0-9]/g, '')}?text=${encodedMsg}`;

  return `
    <div class="person-card">
      <div class="person-card-header">
        <img src="${photoUrl}" alt="${p.fullName}" class="avatar-img" onerror="this.src='${defaultPhoto}'">
        <div class="person-meta">
          <h3>${p.fullName}</h3>
          ${p.documentId ? `<span class="doc-tag"><i class="fa-solid fa-id-card"></i> C.C. ${p.documentId}</span>` : ''}
          <div><span class="badge ${badgeClass}">${p.statusText || p.type}</span></div>
        </div>
      </div>

      <div class="info-list">
        <div class="info-item">
          <i class="fa-solid fa-location-dot"></i>
          <span><strong>Ubicación:</strong> ${p.lastLocation}, ${p.city} (${p.department})</span>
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
        ${p.contactPhone ? `
        <a href="${waUrl}" target="_blank" class="btn btn-success" style="text-decoration: none;">
          <i class="fa-brands fa-whatsapp"></i> Contactar
        </a>` : ''}
      </div>
    </div>
  `;
}

function openPersonModal(personId) {
  const persons = getAllPersons();
  const p = persons.find(item => item.id === personId);
  if (!p) return;

  const modalBody = document.getElementById('modalBody');
  const defaultPhoto = 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=400&q=80';
  const photoUrl = p.photo || defaultPhoto;

  modalBody.innerHTML = `
    <div style="display: flex; gap: 16px; align-items: center; margin-bottom: 20px;">
      <img src="${photoUrl}" style="width: 90px; height: 90px; border-radius: var(--radius-md); object-fit: cover; border: 2px solid var(--border-color);" onerror="this.src='${defaultPhoto}'">
      <div>
        <h2 style="font-family: var(--font-heading); font-size: 1.5rem;">${p.fullName}</h2>
        <p style="color: var(--text-muted); font-size: 0.9rem;">Documento: ${p.documentId || 'No especificado'}</p>
        <span class="badge ${p.type === 'safe' ? 'badge-safe' : p.type === 'rescue' ? 'badge-rescue' : 'badge-missing'}" style="margin-top: 6px;">${p.statusText}</span>
      </div>
    </div>

    <div style="display: flex; flex-direction: column; gap: 10px; background: var(--bg-dark); padding: 16px; border-radius: var(--radius-md); font-size: 0.9rem; margin-bottom: 20px;">
      <div><strong>Última ubicación conocida:</strong> ${p.lastLocation}, ${p.city} (${p.department})</div>
      <div><strong>Contacto familiar:</strong> ${p.contactName || 'No registrado'}</div>
      <div><strong>Teléfono:</strong> ${p.contactPhone || 'No registrado'}</div>
      ${p.description ? `<div><strong>Descripción / Rasgos:</strong> ${p.description}</div>` : ''}
      ${p.medicalNotes ? `<div style="color: #f87171;"><strong>Notas Médicas:</strong> ${p.medicalNotes}</div>` : ''}
      <div><strong>Fecha de reporte:</strong> ${new Date(p.updatedAt).toLocaleString('es-CO')}</div>
    </div>

    <div style="display: flex; gap: 10px; justify-content: flex-end;">
      ${p.contactPhone ? `
        <a href="tel:${p.contactPhone}" class="btn btn-primary" style="text-decoration: none;">
          <i class="fa-solid fa-phone"></i> Llamar
        </a>
      ` : ''}
      <button class="btn btn-secondary" onclick="document.getElementById('personModal').classList.remove('active');">Cerrar</button>
    </div>
  `;

  document.getElementById('personModal').classList.add('active');
}

/* ==========================================================================
   BUSCADOR Y FILTROS EN TIEMPO REAL
   ========================================================================== */
function setupSearchAndFilters() {
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      currentSearchTerm = e.target.value;
      renderPersonsList();
    });
  }

  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilterType = btn.getAttribute('data-filter');
      renderPersonsList();
    });
  });

  const deptSelect = document.getElementById('deptSelect');
  if (deptSelect) {
    deptSelect.addEventListener('change', (e) => {
      currentDept = e.target.value;
      renderPersonsList();
    });
  }
}

/* ==========================================================================
   FORMULARIOS DE REGISTRO
   ========================================================================== */
function setupFormHandlers() {
  // Manejo de carga de fotos
  const photoFile = document.getElementById('missingPhotoFile');
  if (photoFile) {
    photoFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = function(evt) {
          currentPhotoDataUrl = evt.target.result;
          const dropArea = document.getElementById('photoDropArea');
          dropArea.innerHTML = `<img src="${currentPhotoDataUrl}" alt="Previsualización">`;
        };
        reader.readAsDataURL(file);
      }
    });
  }

  // Captura de GPS para "Estoy Bien"
  const btnGetLocation = document.getElementById('btnGetLocation');
  if (btnGetLocation) {
    btnGetLocation.addEventListener('click', () => {
      if (navigator.geolocation) {
        showToast('Obteniendo coordenadas de GPS...', 'info');
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const lat = pos.coords.latitude.toFixed(5);
            const lng = pos.coords.longitude.toFixed(5);
            document.getElementById('safeCoords').value = `${lat}, ${lng}`;
            showToast('¡Ubicación GPS capturada con éxito!', 'success');
          },
          (err) => {
            showToast('No se pudo obtener el GPS automáticamente. Ingresa tu barrio o ciudad.', 'warning');
          }
        );
      } else {
        showToast('Tu navegador no soporta geolocalización.', 'warning');
      }
    });
  }

  // Formulario 1: Registrar Desaparecido
  const formMissing = document.getElementById('formReportMissing');
  if (formMissing) {
    formMissing.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const photoUrlInput = document.getElementById('missingPhotoUrl').value.trim();
      const photoFinal = currentPhotoDataUrl || photoUrlInput || '';

      const newRecord = {
        fullName: document.getElementById('missingName').value.trim(),
        documentId: document.getElementById('missingDoc').value.trim(),
        age: parseInt(document.getElementById('missingAge').value) || null,
        city: document.getElementById('missingCity').value.trim(),
        department: document.getElementById('missingDept').value.trim(),
        type: 'missing',
        statusText: 'Desaparecido',
        lastLocation: document.getElementById('missingLastLoc').value.trim(),
        description: document.getElementById('missingDesc').value.trim(),
        contactName: document.getElementById('missingContactName').value.trim(),
        contactPhone: document.getElementById('missingContactPhone').value.trim(),
        photo: photoFinal,
        coordinates: getRandomColombiaCoordinates(document.getElementById('missingCity').value)
      };

      savePerson(newRecord);
      formMissing.reset();
      currentPhotoDataUrl = '';
      document.getElementById('photoDropArea').innerHTML = `
        <i class="fa-solid fa-camera" style="font-size: 2rem;"></i>
        <span>Haz clic aquí para seleccionar una foto</span>
      `;

      showToast('¡Registro de persona desaparecida publicado exitosamente!', 'success');
      updateStats();
      renderPersonsList();
      switchTab('tab-search');
    });
  }

  // Formulario 2: Reportar Estoy Bien
  const formSafe = document.getElementById('formReportSafe');
  if (formSafe) {
    formSafe.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const statusVal = document.getElementById('safeStatus').value;
      let statusText = 'A salvo';
      if (statusVal === 'safe') statusText = 'A salvo en Albergue / Casa';
      if (statusVal === 'injured') statusText = 'En Centro Médico / Herido';
      if (statusVal === 'rescue') statusText = '¡REQUIERE RESCATE URGENTE!';

      const coordsStr = document.getElementById('safeCoords').value;
      let coords = null;
      if (coordsStr.includes(',')) {
        const parts = coordsStr.split(',');
        coords = { lat: parseFloat(parts[0]), lng: parseFloat(parts[1]) };
      } else {
        coords = getRandomColombiaCoordinates(document.getElementById('safeCity').value);
      }

      const newRecord = {
        fullName: document.getElementById('safeName').value.trim(),
        documentId: document.getElementById('safeDoc').value.trim(),
        type: statusVal,
        statusText: statusText,
        city: document.getElementById('safeCity').value.trim(),
        department: document.getElementById('safeDept').value.trim(),
        lastLocation: document.getElementById('safeLocation').value.trim(),
        contactName: document.getElementById('safeName').value.trim(),
        contactPhone: document.getElementById('safePhone').value.trim(),
        description: document.getElementById('safeNotes').value.trim(),
        coordinates: coords
      };

      savePerson(newRecord);
      formSafe.reset();

      showToast('¡Tu reporte de estado ha sido publicado! Tus familiares podrán ubicarte.', 'success');
      updateStats();
      renderPersonsList();
      switchTab('tab-search');
    });
  }
}

/* ==========================================================================
   INTEGRACIÓN DEL MAPA DE CRISIS (LEAFLET.JS)
   ========================================================================== */
function initMap() {
  if (map) {
    map.invalidateSize();
    return;
  }

  // Coordenadas iniciales centras en Eje Cafetero / Quindío, Colombia
  map = L.map('map').setView([4.5422, -75.6664], 10);

  // Layer de Mapa Oscuro (CartoDB Dark Matter)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  renderMapMarkers('all');
}

function renderMapMarkers(filterType = 'all') {
  if (!map) return;

  // Limpiar marcadores existentes
  mapMarkers.forEach(m => map.removeLayer(m));
  mapMarkers = [];

  const persons = getAllPersons();
  const shelters = getAllShelters();

  // Agregar marcadores de personas
  persons.forEach(p => {
    if (!p.coordinates) return;
    if (filterType !== 'all' && filterType !== 'shelter' && p.type !== filterType) return;
    if (filterType === 'shelter') return;

    let markerColor = '#f59e0b'; // Desaparecido (Amarillo)
    if (p.type === 'safe') markerColor = '#10b981'; // Verde
    if (p.type === 'rescue') markerColor = '#ef4444'; // Rojo
    if (p.type === 'injured') markerColor = '#3b82f6'; // Azul

    const customIcon = L.divIcon({
      className: 'custom-map-pin',
      html: `<div style="background-color: ${markerColor}; width: 16px; height: 16px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 10px ${markerColor};"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    const marker = L.marker([p.coordinates.lat, p.coordinates.lng], { icon: customIcon }).addTo(map);
    marker.bindPopup(`
      <div style="font-family: sans-serif; color: #111;">
        <h4 style="margin: 0 0 4px 0;">${p.fullName}</h4>
        <span style="font-weight: bold; color: ${markerColor};">${p.statusText}</span>
        <p style="margin: 4px 0 0 0; font-size: 0.85rem;">${p.lastLocation}, ${p.city}</p>
        <button onclick="openPersonModal('${p.id}')" style="margin-top: 8px; padding: 4px 8px; background: #333; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 0.8rem;">Ver Ficha</button>
      </div>
    `);

    mapMarkers.push(marker);
  });

  // Agregar albergues (Pines Azules Grandes)
  if (filterType === 'all' || filterType === 'shelter') {
    shelters.forEach(s => {
      if (!s.coordinates) return;

      const shelterIcon = L.divIcon({
        className: 'shelter-map-pin',
        html: `<div style="background-color: #3b82f6; width: 22px; height: 22px; border-radius: 6px; border: 2px solid #fff; color: white; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: bold;"><i class="fa-solid fa-hospital"></i></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      const marker = L.marker([s.coordinates.lat, s.coordinates.lng], { icon: shelterIcon }).addTo(map);
      marker.bindPopup(`
        <div style="font-family: sans-serif; color: #111;">
          <h4 style="margin: 0 0 4px 0; color: #1d4ed8;">${s.name}</h4>
          <p style="margin: 2px 0;"><strong>Ocupación:</strong> ${s.occupied} / ${s.capacity} personas</p>
          <p style="margin: 2px 0; font-size: 0.85rem;">${s.address}, ${s.city}</p>
          <p style="margin: 4px 0; font-size: 0.8rem; color: #666;">Tel: ${s.contactPhone}</p>
        </div>
      `);

      mapMarkers.push(marker);
    });
  }
}

/* ==========================================================================
   ALBERGUES Y RECURSOS
   ========================================================================== */
function renderSheltersList() {
  const container = document.getElementById('sheltersGrid');
  if (!container) return;

  const shelters = getAllShelters();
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
          <span><strong>Contacto:</strong> ${s.contactPhone}</span>
        </div>
      </div>

      <div style="margin-top: 10px;">
        <strong style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase;">Servicios Disponibles:</strong>
        <div style="display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px;">
          ${s.services.map(srv => `<span style="font-size: 0.75rem; background: var(--bg-dark); padding: 3px 8px; border-radius: 4px; border: 1px solid var(--border-color);">${srv}</span>`).join('')}
        </div>
      </div>
    </div>
  `).join('');
}

/* ==========================================================================
   ESTADÍSTICAS Y EXPORTACIÓN
   ========================================================================== */
function updateStats() {
  const persons = getAllPersons();
  const missingCount = persons.filter(p => p.type === 'missing').length;
  const safeCount = persons.filter(p => p.type === 'safe').length;
  const rescueCount = persons.filter(p => p.type === 'rescue').length;

  document.getElementById('statMissingCount').textContent = missingCount;
  document.getElementById('statSafeCount').textContent = safeCount;
  document.getElementById('statRescueCount').textContent = rescueCount;
}

function setupExport() {
  const btnExport = document.getElementById('btnExportData');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      exportPersonsAsCSV();
      showToast('Descargando archivo CSV de registros para uso en campo...', 'info');
    });
  }
}

/* ==========================================================================
   UTILIDADES
   ========================================================================== */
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

function getRandomColombiaCoordinates(city = '') {
  // Coordenadas aproximadas para municipios comunes
  const cityMap = {
    'armenia': { lat: 4.5422, lng: -75.6664 },
    'calarca': { lat: 4.5298, lng: -75.6421 },
    'calarcá': { lat: 4.5298, lng: -75.6421 },
    'pereira': { lat: 4.8133, lng: -75.6961 },
    'manizales': { lat: 5.0689, lng: -75.5174 },
    'cali': { lat: 3.4516, lng: -76.5320 },
    'bucaramanga': { lat: 7.1378, lng: -73.1214 },
    'bogota': { lat: 4.7110, lng: -74.0721 },
    'bogotá': { lat: 4.7110, lng: -74.0721 }
  };

  const key = (city || '').toLowerCase().trim();
  const base = cityMap[key] || { lat: 4.5422, lng: -75.6664 };
  
  // Agregar varianza leve
  return {
    lat: base.lat + (Math.random() - 0.5) * 0.02,
    lng: base.lng + (Math.random() - 0.5) * 0.02
  };
}
