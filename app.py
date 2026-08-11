import os
import sqlite3
import json
import csv
import io
from datetime import datetime
from flask import Flask, render_template, request, jsonify, Response, send_from_directory
from werkzeug.utils import secure_filename

app = Flask(__name__)
app.config['SECRET_KEY'] = 'sos-colombia-terremoto-key'
app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), 'static', 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16 MB max

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

# Crear directorio de cargas si no existe
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

DB_FILE = os.path.join(os.path.dirname(__file__), 'database.db')

def get_db():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    return conn

def ensure_tables_exist():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='persons'")
    if cursor.fetchone()[0] == 0:
        init_db()
    else:
        conn.close()

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # Tabla de Personas (Desaparecidos, A salvo, Heridos, Auxilio)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS persons (
            id TEXT PRIMARY KEY,
            full_name TEXT NOT NULL,
            document_id TEXT,
            type TEXT NOT NULL, -- 'missing', 'safe', 'rescue', 'injured'
            status_text TEXT NOT NULL,
            age INTEGER,
            city TEXT NOT NULL,
            department TEXT NOT NULL,
            last_location TEXT NOT NULL,
            lat REAL,
            lng REAL,
            photo TEXT,
            description TEXT,
            contact_name TEXT,
            contact_phone TEXT,
            medical_notes TEXT,
            created_at TEXT NOT NULL
        )
    ''')

    # Tabla de Albergues y Centros Médicos
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS shelters (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            city TEXT NOT NULL,
            department TEXT NOT NULL,
            address TEXT NOT NULL,
            lat REAL,
            lng REAL,
            capacity INTEGER,
            occupied INTEGER,
            services TEXT,
            contact_phone TEXT,
            status TEXT
        )
    ''')

    conn.commit()

def seed_data(cursor):
    # La base de datos inicia limpia sin registros simulados
    pass

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# ==================== RUTAS DE LA APLICACIÓN ====================

@app.before_request
def check_db_initialized():
    ensure_tables_exist()

@app.route('/')
@app.route('/buscar')
@app.route('/estoy-bien')
@app.route('/reportar-desaparecido')
@app.route('/mapa')
def index():
    return render_template('index.html')

@app.route('/api/persons', methods=['GET'])
def get_persons():
    query = request.args.get('q', '').strip().lower()
    person_type = request.args.get('type', 'all').strip()
    department = request.args.get('department', 'all').strip()

    conn = get_db()
    cursor = conn.cursor()

    sql = 'SELECT * FROM persons WHERE 1=1'
    params = []

    if person_type != 'all':
        sql += ' AND type = ?'
        params.append(person_type)

    if department != 'all':
        sql += ' AND department = ?'
        params.append(department)

    if query:
        sql += ' AND (LOWER(full_name) LIKE ? OR LOWER(document_id) LIKE ? OR LOWER(city) LIKE ? OR LOWER(last_location) LIKE ?)'
        wildcard = f'%{query}%'
        params.extend([wildcard, wildcard, wildcard, wildcard])

    sql += ' ORDER BY created_at DESC'
    cursor.execute(sql, params)
    rows = cursor.fetchall()
    conn.close()

    persons = [dict(row) for row in rows]
    return jsonify(persons)

@app.route('/api/persons', methods=['POST'])
def add_person():
    data = request.form.to_dict() if request.form else request.get_json() or {}

    full_name = data.get('fullName') or data.get('full_name')
    if not full_name:
        return jsonify({'error': 'El nombre completo es obligatorio'}), 400

    person_id = f"per_{int(datetime.now().timestamp() * 1000)}"
    person_type = data.get('type', 'missing')
    status_text = data.get('statusText') or data.get('status_text') or ('Desaparecido' if person_type == 'missing' else 'A salvo')
    
    photo_path = data.get('photo', '')
    
    # Procesar archivo subido si existe
    if 'photo_file' in request.files:
        file = request.files['photo_file']
        if file and allowed_file(file.filename):
            filename = secure_filename(f"{person_id}_{file.filename}")
            file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
            photo_path = f"/static/uploads/{filename}"

    lat = float(data.get('lat')) if data.get('lat') else None
    lng = float(data.get('lng')) if data.get('lng') else None
    age = int(data.get('age')) if data.get('age') else None

    created_at = datetime.now().isoformat()

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO persons (id, full_name, document_id, type, status_text, age, city, department, last_location, lat, lng, photo, description, contact_name, contact_phone, medical_notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (
        person_id,
        full_name,
        data.get('documentId') or data.get('document_id', ''),
        person_type,
        status_text,
        age,
        data.get('city', 'Armenia'),
        data.get('department', 'Quindío'),
        data.get('lastLocation') or data.get('last_location', 'En zona del sismo'),
        lat,
        lng,
        photo_path,
        data.get('description', ''),
        data.get('contactName') or data.get('contact_name', ''),
        data.get('contactPhone') or data.get('contact_phone', ''),
        data.get('medicalNotes') or data.get('medical_notes', ''),
        created_at
    ))
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'id': person_id, 'message': 'Registro guardado exitosamente'}), 201

@app.route('/api/persons/<person_id>', methods=['GET'])
def get_person_detail(person_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM persons WHERE id = ?', (person_id,))
    row = cursor.fetchone()
    conn.close()

    if not row:
        return jsonify({'error': 'Persona no encontrada'}), 404

    return jsonify(dict(row))

@app.route('/api/persons/<person_id>', methods=['DELETE'])
@app.route('/api/persons/<person_id>/delete', methods=['POST', 'GET'])
def delete_person(person_id):
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM persons WHERE id = ?', (person_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True, 'message': 'Registro eliminado correctamente'})

@app.route('/api/shelters', methods=['GET'])
def get_shelters():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM shelters')
    rows = cursor.fetchall()
    conn.close()

    return jsonify([dict(row) for row in rows])

@app.route('/api/stats', methods=['GET'])
def get_stats():
    conn = get_db()
    cursor = conn.cursor()
    
    cursor.execute("SELECT COUNT(*) FROM persons WHERE type = 'missing'")
    missing_count = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM persons WHERE type = 'safe'")
    safe_count = cursor.fetchone()[0]
    
    cursor.execute("SELECT COUNT(*) FROM persons WHERE type = 'rescue'")
    rescue_count = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM persons WHERE type = 'injured'")
    injured_count = cursor.fetchone()[0]
    
    conn.close()

    return jsonify({
        'missing': missing_count,
        'safe': safe_count,
        'rescue': rescue_count,
        'injured': injured_count,
        'total': missing_count + safe_count + rescue_count + injured_count
    })

@app.route('/api/import/csv', methods=['POST'])
def import_csv():
    if 'file' not in request.files:
        return jsonify({'error': 'No se envió ningún archivo CSV'}), 400

    file = request.files['file']
    if not file or file.filename == '':
        return jsonify({'error': 'Archivo no válido'}), 400

    try:
        content = file.stream.read().decode('utf-8-sig', errors='replace')
        stream = io.StringIO(content, newline=None)
        csv_reader = csv.reader(stream)

        header = next(csv_reader, None)  # Leer encabezado
        imported_count = 0

        conn = get_db()
        cursor = conn.cursor()

        for row in csv_reader:
            if not row or len(row) < 2:
                continue

            person_id = f"per_{int(datetime.now().timestamp() * 1000)}_{imported_count}"
            full_name = row[0].strip() if len(row) > 0 else 'Desconocido'
            document_id = row[1].strip() if len(row) > 1 else ''
            city = row[2].strip() if len(row) > 2 else 'Armenia'
            department = row[3].strip() if len(row) > 3 else 'Quindío'
            last_location = row[4].strip() if len(row) > 4 else 'Zona afectada'
            contact_name = row[5].strip() if len(row) > 5 else ''
            contact_phone = row[6].strip() if len(row) > 6 else ''
            description = row[7].strip() if len(row) > 7 else 'Importado desde lista oficial/comunitaria.'

            created_at = datetime.now().isoformat()

            cursor.execute('''
                INSERT INTO persons (id, full_name, document_id, type, status_text, age, city, department, last_location, lat, lng, photo, description, contact_name, contact_phone, medical_notes, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ''', (
                person_id, full_name, document_id, 'missing', 'Desaparecido',
                None, city, department, last_location, 4.5422, -75.6664, '',
                description, contact_name, contact_phone, '', created_at
            ))
            imported_count += 1

        conn.commit()
        conn.close()

        return jsonify({'success': True, 'count': imported_count, 'message': f'Se importaron {imported_count} personas correctamente.'})
    except Exception as e:
        return jsonify({'error': f'Error al procesar el archivo CSV: {str(e)}'}), 500

@app.route('/api/export/csv', methods=['GET'])
def export_csv():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM persons ORDER BY created_at DESC')
    rows = cursor.fetchall()
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['ID', 'Nombre Completo', 'Documento ID', 'Tipo', 'Estado', 'Edad', 'Ciudad', 'Departamento', 'Ubicacion', 'Latitud', 'Longitud', 'Contacto', 'Telefono', 'Fecha'])

    for row in rows:
        writer.writerow([
            row['id'], row['full_name'], row['document_id'], row['type'],
            row['status_text'], row['age'], row['city'], row['department'],
            row['last_location'], row['lat'], row['lng'], row['contact_name'],
            row['contact_phone'], row['created_at']
        ])

    return Response(
        output.getvalue(),
        mimetype='text/csv',
        headers={'Content-Disposition': f'attachment; filename=sos_colombia_reporte_{datetime.now().strftime("%Y%m%d_%H%M")}.csv'}
    )

@app.route('/api/export/json', methods=['GET'])
def export_json():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM persons')
    p_rows = [dict(row) for row in cursor.fetchall()]
    cursor.execute('SELECT * FROM shelters')
    s_rows = [dict(row) for row in cursor.fetchall()]
    conn.close()

    data = {
        'exported_at': datetime.now().isoformat(),
        'persons': p_rows,
        'shelters': s_rows
    }

    return jsonify(data)

if __name__ == '__main__':
    init_db()
    print("Servidor SOS Colombia Terremoto ejecutándose en http://127.0.0.1:5000")
    app.run(host='0.0.0.0', port=5000, debug=True)
