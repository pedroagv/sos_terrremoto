/**
 * data.js - SOS Colombia Terremoto
 * Gestión de datos de emergencia, persistencia local y sincronización simulada online.
 */

const STORAGE_KEY_PERSONS = 'sos_colombia_persons_v1';
const STORAGE_KEY_SHELTERS = 'sos_colombia_shelters_v1';

// Registros iniciales realistas para pruebas e interacción inmediata en regiones de Colombia
const INITIAL_PERSONS = [
  {
    id: 'per_001',
    fullName: 'Carlos Alberto Restrepo Gómez',
    documentId: '1094857210',
    type: 'missing', // 'missing' | 'safe' | 'injured' | 'rescue'
    statusText: 'Desaparecido',
    age: 34,
    city: 'Armenia',
    department: 'Quindío',
    lastLocation: 'Barrio Granada, cerca del Parque de la Vida',
    coordinates: { lat: 4.5422, lng: -75.6664 },
    photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    description: 'Vestía camiseta azul de Colombia, jean oscuro y tenis negros. Cicatriz en la ceja izquierda.',
    contactName: 'María Restrepo (Hermana)',
    contactPhone: '+57 310 456 7890',
    updatedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    medicalNotes: 'Requiere medicación diaria para la hipertensión.'
  },
  {
    id: 'per_002',
    fullName: 'Lucía Elena Morales Ríos',
    documentId: '41928374',
    type: 'safe',
    statusText: 'A salvo en Albergue',
    age: 62,
    city: 'Calarcá',
    department: 'Quindío',
    lastLocation: 'Albergue Estadio Guillermo Jaramillo',
    coordinates: { lat: 4.5298, lng: -75.6421 },
    photo: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
    description: 'Se encuentra bien de salud, acompañada por su nieta Valentina.',
    contactName: 'Jorge Morales (Hijo)',
    contactPhone: '+57 312 987 6543',
    updatedAt: new Date(Date.now() - 3600000 * 1).toISOString(),
    medicalNotes: 'Sin heridas graves. Recibió atención primaria.'
  },
  {
    id: 'per_003',
    fullName: 'Mateo Osorio Zuluaga',
    documentId: '1088321945',
    type: 'rescue',
    statusText: 'Requiere Rescate Urgente',
    age: 28,
    city: 'Pereira',
    department: 'Risaralda',
    lastLocation: 'Edificio Los Alpes, Cra 7 # 21-40, Apto 402',
    coordinates: { lat: 4.8133, lng: -75.6961 },
    photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
    description: 'Atrapado en estructura colapsada parcialmente. Tiene señal telefónica intermitente.',
    contactName: 'Lina Zuluaga (Madre)',
    contactPhone: '+57 300 112 2334',
    updatedAt: new Date(Date.now() - 3600000 * 0.5).toISOString(),
    medicalNotes: 'Posible fractura en miembro inferior derecho.'
  },
  {
    id: 'per_004',
    fullName: 'Esperanza Gómez de Pérez',
    documentId: '24982103',
    type: 'injured',
    statusText: 'En Hospital / Herido',
    age: 71,
    city: 'Manizales',
    department: 'Caldas',
    lastLocation: 'Hospital Universitario de Calarcá - Sala Urgencias',
    coordinates: { lat: 5.0689, lng: -75.5174 },
    photo: 'https://images.unsplash.com/photo-1566492031773-4f4e44671857?auto=format&fit=crop&w=400&q=80',
    description: 'Recibiendo atención médica. Estable.',
    contactName: 'Dr. Fernando Silva (Médico a cargo)',
    contactPhone: '+57 318 555 0192',
    updatedAt: new Date(Date.now() - 3600000 * 4).toISOString(),
    medicalNotes: 'Contusión leve y deshidratación.'
  },
  {
    id: 'per_005',
    fullName: 'Andrés Felipe Caicedo',
    documentId: '1113678901',
    type: 'safe',
    statusText: 'A salvo en Casa de Familiar',
    age: 22,
    city: 'Cali',
    department: 'Valle del Cauca',
    lastLocation: 'Barrio El Peñón',
    coordinates: { lat: 3.4516, lng: -76.5320 },
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
    description: 'Logré evacuar a tiempo. Sin energía ni datos estables pero bien.',
    contactName: 'Andrés Caicedo',
    contactPhone: '+57 315 777 8899',
    updatedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    medicalNotes: 'En buen estado físico.'
  },
  {
    id: 'per_006',
    fullName: 'Sofía Ramírez Hernández',
    documentId: '1098432111',
    type: 'missing',
    statusText: 'Desaparecido',
    age: 19,
    city: 'Bucaramanga',
    department: 'Santander',
    lastLocation: 'Universidad Industrial de Santander (UIS)',
    coordinates: { lat: 7.1378, lng: -73.1214 },
    photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    description: 'Chaqueta roja, morral negro Adidas. Mide 1.62m, cabello castaño largo.',
    contactName: 'Patricia Hernández',
    contactPhone: '+57 316 222 3344',
    updatedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    medicalNotes: 'Asmática. Lleva inhalador.'
  }
];

const INITIAL_SHELTERS = [
  {
    id: 'sh_001',
    name: 'Albergue Temporal Estadio Guillermo Jaramillo',
    city: 'Calarcá',
    department: 'Quindío',
    address: 'Calle 30 con Carrera 24',
    coordinates: { lat: 4.5298, lng: -75.6421 },
    capacity: 450,
    occupied: 280,
    services: ['Agua potable', 'Atención médica', 'Alimentos', 'Camas fijas', 'Punto de recarga móvil'],
    contactPhone: '+57 (6) 742 1100',
    status: 'Disponible'
  },
  {
    id: 'sh_002',
    name: 'Centro de Acopio y Albergue Colegio Inem',
    city: 'Armenia',
    department: 'Quindío',
    address: 'Av. Bolívar # 22-00',
    coordinates: { lat: 4.5422, lng: -75.6664 },
    capacity: 600,
    occupied: 520,
    services: ['Primeros auxilios', 'Comedor comunitario', 'Búsqueda de familiares', 'Apoyo psicológico'],
    contactPhone: '+57 (6) 749 3300',
    status: 'Casi Lleno'
  },
  {
    id: 'sh_003',
    name: 'Hospital de Campaña Cruz Roja - Plaza de Bolívar',
    city: 'Pereira',
    department: 'Risaralda',
    address: 'Plaza de Bolívar, Centro',
    coordinates: { lat: 4.8133, lng: -75.6961 },
    capacity: 200,
    occupied: 140,
    services: ['Triage médico', 'Cirugía menor', 'Distribución de kits de aseo'],
    contactPhone: 'Línea Cruz Roja 132',
    status: 'Operativo 24/7'
  }
];

// Inicializar datos en LocalStorage si no existen
function initDataStore() {
  if (!localStorage.getItem(STORAGE_KEY_PERSONS)) {
    localStorage.setItem(STORAGE_KEY_PERSONS, JSON.stringify(INITIAL_PERSONS));
  }
  if (!localStorage.getItem(STORAGE_KEY_SHELTERS)) {
    localStorage.setItem(STORAGE_KEY_SHELTERS, JSON.stringify(INITIAL_SHELTERS));
  }
}

// Obtener todas las personas
function getAllPersons() {
  initDataStore();
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_PERSONS)) || [];
  } catch (e) {
    console.error('Error al leer storage:', e);
    return INITIAL_PERSONS;
  }
}

// Guardar nueva persona
function savePerson(personData) {
  const persons = getAllPersons();
  const newPerson = {
    id: 'per_' + Date.now(),
    updatedAt: new Date().toISOString(),
    ...personData
  };
  persons.unshift(newPerson);
  localStorage.setItem(STORAGE_KEY_PERSONS, JSON.stringify(persons));
  return newPerson;
}

// Obtener todos los albergues
function getAllShelters() {
  initDataStore();
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY_SHELTERS)) || [];
  } catch (e) {
    return INITIAL_SHELTERS;
  }
}

// Exportar base de datos a formato JSON
function exportDataAsJSON() {
  const data = {
    exportDate: new Date().toISOString(),
    persons: getAllPersons(),
    shelters: getAllShelters()
  };
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", `sos_colombia_datos_${new Date().toISOString().slice(0, 10)}.json`);
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

// Exportar a CSV de personas
function exportPersonsAsCSV() {
  const persons = getAllPersons();
  if (persons.length === 0) return;

  const headers = ['ID', 'Nombre Completo', 'Documento ID', 'Tipo Estado', 'Estado', 'Edad', 'Ciudad', 'Departamento', 'Ubicacion', 'Contacto', 'Telefono', 'Fecha Actualizacion'];
  const rows = persons.map(p => [
    p.id,
    `"${p.fullName || ''}"`,
    `"${p.documentId || ''}"`,
    p.type,
    `"${p.statusText || ''}"`,
    p.age || '',
    `"${p.city || ''}"`,
    `"${p.department || ''}"`,
    `"${p.lastLocation || ''}"`,
    `"${p.contactName || ''}"`,
    `"${p.contactPhone || ''}"`,
    p.updatedAt
  ]);

  const csvContent = "data:text/csv;charset=utf-8," 
    + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `sos_colombia_reporte_personas_${new Date().toISOString().slice(0,10)}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Ejecutar inicialización
initDataStore();
