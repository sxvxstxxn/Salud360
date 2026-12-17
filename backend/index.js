// Inicio de sesión y configuración principal del servidor
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const express = require('express');
const cors = require('cors');
const pool = require('./db');
require('dotenv').config();

const app = express();
app.disable('x-powered-by');

const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : false
}));
app.use(express.json());

// ==========================================
// INICIO MÓDULO: AUTENTICACIÓN (LOGIN)
// ==========================================
app.post('/api/auth/login', async(req, res) => {
    const { correo, contrasena } = req.body;

    try {
        // 1. Buscar si el usuario existe por su correo
        const query = 'SELECT * FROM usuario WHERE correo_electronico = $1';
        const result = await pool.query(query, [correo]);

        // Si no existe el usuario, rebotamos la petición
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const usuario = result.rows[0];

        // 2. Verificar la contraseña
        // NOTA: bcrypt.compare compara la contraseña que envía Angular con el Hash de la BD
        const passwordValida = await bcrypt.compare(contrasena, usuario.contrasena);

        if (!passwordValida) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        // 3. Si todo está bien, generamos el "Pase VIP" (Token JWT)
        const token = jwt.sign({ id_usuario: usuario.id_usuario, rol: usuario.rol_usuario },
            process.env.JWT_SECRET, { expiresIn: '2h' } // El token dura 2 horas
        );

        // 4. Devolvemos el token y el rol a Angular
        res.json({
            mensaje: 'Login exitoso',
            token: token,
            usuario: {
                id_usuario: usuario.id_usuario,
                correo_electronico: usuario.correo_electronico,
                rol_usuario: usuario.rol_usuario
            }
        });

    } catch (error) {
        console.error('Error en el login:', error.message);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// ==========================================
// FIN MÓDULO: AUTENTICACIÓN (LOGIN)
// ==========================================


// Endpoint para obtener la lista de pacientes
app.get('/api/pacientes', async(req, res) => {
    try {
        const query = `
            SELECT p.id_paciente, per.cedula, per.nombres, per.apellidos, 
                   per.telefono, per.estado, p.sexo, p.fecha_nacimiento 
            FROM paciente p
            INNER JOIN persona per ON p.id_persona = per.id_persona;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error(error.message);
        res.status(500).send('Error en el servidor');
    }
});
// Endpoint para crear un nuevo Paciente (Persona + Paciente)
app.post('/api/pacientes', async(req, res) => {
    const { cedula, nombres, apellidos, telefono, fecha_nacimiento, sexo, direccion } = req.body;

    const client = await pool.connect();

    try {
        await client.query('BEGIN'); // Inicia la transacción

        // 1. Insertar en la tabla base: persona
        const insertPersonaText = `
            INSERT INTO persona (cedula, nombres, apellidos, telefono, estado) 
            VALUES ($1, $2, $3, $4, true) RETURNING id_persona
        `;
        const personaValues = [cedula, nombres, apellidos, telefono];
        const personaRes = await client.query(insertPersonaText, personaValues);

        const idPersona = personaRes.rows[0].id_persona;

        // 2. Insertar en la tabla hija: paciente (incluyendo fecha_nacimiento, sexo y direccion)
        const insertPacienteText = `
            INSERT INTO paciente (id_persona, fecha_nacimiento, sexo, direccion) 
            VALUES ($1, $2, $3, $4) RETURNING id_paciente
        `;
        const pacienteValues = [idPersona, fecha_nacimiento, sexo, direccion];
        await client.query(insertPacienteText, pacienteValues);

        await client.query('COMMIT'); // Confirma los cambios

        res.status(201).json({ message: 'Paciente registrado exitosamente' });

    } catch (error) {
        await client.query('ROLLBACK'); // Deshace todo si hay error
        console.error('Error al registrar paciente:', error.message);
        res.status(400).json({ error: error.message });
    } finally {
        client.release();
    }
});

// Obtener un paciente por ID
app.get('/api/pacientes/:id', async(req, res) => {
    try {
        const { id } = req.params;
        const query = `
            SELECT p.id_paciente, per.id_persona, per.cedula, per.nombres, per.apellidos, 
                   per.telefono, per.estado, p.fecha_nacimiento, p.sexo, p.direccion 
            FROM paciente p
            INNER JOIN persona per ON p.id_persona = per.id_persona
            WHERE p.id_paciente = $1;
        `;
        const result = await pool.query(query, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Paciente no encontrado' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error(error.message);
        res.status(500).send('Error al obtener el paciente');
    }
});

// Actualizar paciente (Afecta de forma completa a Persona y Paciente)
app.put('/api/pacientes/:id', async(req, res) => {
    const { id } = req.params; // Este es el id_paciente
    const { cedula, nombres, apellidos, telefono, direccion, fecha_nacimiento, sexo } = req.body;

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Primero averiguamos el id_persona relacionado a este id_paciente
        const idRes = await client.query('SELECT id_persona FROM paciente WHERE id_paciente = $1', [id]);
        if (idRes.rows.length === 0) throw new Error('Paciente no existe');
        const idPersona = idRes.rows[0].id_persona;

        // Actualizamos tabla Persona (cedula, nombres, apellidos, telefono)
        await client.query(`
            UPDATE persona 
            SET cedula = $1, nombres = $2, apellidos = $3, telefono = $4 
            WHERE id_persona = $5
        `, [cedula, nombres, apellidos, telefono, idPersona]);

        // Actualizamos tabla Paciente (direccion, fecha_nacimiento, sexo)
        await client.query(`
            UPDATE paciente 
            SET direccion = $1, fecha_nacimiento = $2, sexo = $3 
            WHERE id_paciente = $4
        `, [direccion, fecha_nacimiento, sexo, id]);

        await client.query('COMMIT');
        res.json({ message: 'Paciente actualizado exitosamente' });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error(error.message);
        res.status(400).json({ error: error.message });
    } finally {
        client.release();
    }
});

// "Eliminar" (Desactivar) paciente
app.patch('/api/pacientes/:id/desactivar', async(req, res) => {
    const { id } = req.params;

    try {
        const idRes = await pool.query('SELECT id_persona FROM paciente WHERE id_paciente = $1', [id]);

        if (idRes.rows.length === 0) {
            return res.status(404).json({ error: 'Paciente no encontrado' });
        }

        const idPersona = idRes.rows[0].id_persona;

        await pool.query('UPDATE persona SET estado = false WHERE id_persona = $1', [idPersona]);

        res.json({ message: 'Paciente desactivado del sistema' });
    } catch (error) {
        console.error(error.message);
        res.status(500).send('Error al desactivar el paciente');
    }
});

// ==========================================
// MÓDULO: especialidades y diagnósticos (CIE-10)
// ==========================================

// Obtener todas las especialidades activas
app.get('/api/especialidades', async(req, res) => {
    try {
        const result = await pool.query('SELECT * FROM especialidad ORDER BY nombre');
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 1. CREAR una nueva especialidad (POST)
app.post('/api/especialidades', async(req, res) => {
    const { nombre, descripcion, estado } = req.body;

    try {
        const query = `
            INSERT INTO especialidad (nombre, descripcion, estado)
            VALUES ($1, $2, $3)
            RETURNING *;
        `;
        const estadoFinal = estado !== undefined ? estado : true;
        const result = await pool.query(query, [nombre, descripcion, estadoFinal]);

        res.status(201).json({
            message: 'Especialidad creada exitosamente',
            especialidad: result.rows[0]
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 2. ACTUALIZAR una especialidad (PUT)
app.put('/api/especialidades/:id', async(req, res) => {
    const { id } = req.params;
    // Agregamos 'estado'
    const { nombre, descripcion, estado } = req.body;

    try {
        const query = `
            UPDATE especialidad 
            SET nombre = $1, descripcion = $2, estado = $3
            WHERE id_especialidad = $4
            RETURNING *;
        `;
        const result = await pool.query(query, [nombre, descripcion, estado, id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'La especialidad no existe' });
        }

        res.json({
            message: 'Especialidad actualizada correctamente',
            especialidad: result.rows[0]
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// 3. DESACTIVAR una especialidad - Borrado lógico (PATCH)
app.patch('/api/especialidades/:id/desactivar', async(req, res) => {
    const { id } = req.params; // id_especialidad

    try {
        const query = `
            UPDATE especialidad 
            SET estado = false 
            WHERE id_especialidad = $1
            RETURNING id_especialidad;
        `;
        const result = await pool.query(query, [id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'La especialidad no existe' });
        }

        res.json({ message: 'Especialidad desactivada del sistema' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Obtener todos los diagnósticos (CIE-10)
app.get('/api/diagnosticos', async(req, res) => {
    try {
        const result = await pool.query('SELECT * FROM diagnostico ORDER BY codigo');
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// MÓDULO: MÉDICOS
// ==========================================

// Obtener lista de médicos con sus especialidades
// Obtener todos los médicos (GET)
app.get('/api/medicos', async(req, res) => {
    try {
        const query = `
            SELECT 
                m.id_medico,
                m.numero_licencia,
                p.cedula,
                p.nombres,
                p.apellidos,
                p.telefono,
                p.estado,
                u.correo_electronico,
                string_agg(e.nombre, ', ') AS especialidades,
                string_agg(e.id_especialidad::text, ',') AS id_especialidades -- <-- NUEVO CAMPO
            FROM medico m
            INNER JOIN persona p ON m.id_persona = p.id_persona
            INNER JOIN usuario u ON m.id_persona = u.id_persona
            LEFT JOIN medico_especialidad me ON m.id_medico = me.id_medico
            LEFT JOIN especialidad e ON me.id_especialidad = e.id_especialidad
            GROUP BY m.id_medico, m.numero_licencia, p.cedula, p.nombres, p.apellidos, p.telefono, p.estado, u.correo_electronico;
        `;
        const resultado = await pool.query(query);
        res.json(resultado.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Obtener el horario de un médico específico
app.get('/api/medicos/:id/horarios', async(req, res) => {
    const { id } = req.params;
    try {
        const query = `
      SELECT dia_semana, hora_inicio, hora_fin, duracion 
      FROM horario_medico 
      WHERE id_medico = $1 ORDER BY dia_semana, hora_inicio;
    `;
        const result = await pool.query(query, [id]);
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 1. CREAR un nuevo médico (POST)
app.post('/api/medicos', async(req, res) => {
    const {
        cedula,
        nombres,
        apellidos,
        telefono,
        correo_electronico,
        contrasena,
        numero_licencia,
        especialidades,
        estado
    } = req.body;

    // 1. Validación de campos obligatorios antes de abrir la conexión/transacción
    if (!cedula || !nombres || !apellidos || !correo_electronico || !contrasena || !numero_licencia) {
        return res.status(400).json({
            error: 'Faltan campos obligatorios: cedula, nombres, apellidos, correo_electronico, contrasena y numero_licencia'
        });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(contrasena, saltRounds);

        // Paso 1: Insertar en tabla persona
        const insertPersonaQuery = `
            INSERT INTO persona (cedula, nombres, apellidos, telefono, estado)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id_persona;
        `;
        const estadoFinal = typeof estado === 'boolean' ? estado : true;
        const personaResult = await client.query(insertPersonaQuery, [
            cedula.trim(),
            nombres.trim(),
            apellidos.trim(),
            telefono || null,
            estadoFinal
        ]);
        const idPersona = personaResult.rows[0].id_persona;

        // Paso 2: Crear el usuario para el login
        const insertUsuarioQuery = `
            INSERT INTO usuario (id_persona, correo_electronico, contrasena, rol_usuario)
            VALUES ($1, $2, $3, $4)
            RETURNING id_usuario;
        `;
        const usuarioResult = await client.query(insertUsuarioQuery, [
            idPersona,
            correo_electronico.trim().toLowerCase(),
            hashedPassword,
            'Medico'
        ]);
        const idUsuario = usuarioResult.rows[0].id_usuario;

        // Paso 3: Insertar en la tabla medico
        const insertMedicoQuery = `
            INSERT INTO medico (id_persona, id_usuario, numero_licencia)
            VALUES ($1, $2, $3)
            RETURNING id_medico;
        `;
        const medicoResult = await client.query(insertMedicoQuery, [
            idPersona,
            idUsuario,
            numero_licencia.trim()
        ]);
        const idMedico = medicoResult.rows[0].id_medico;

        // Paso 4: Insertar especialidades solo si se recibió un arreglo válido
        if (Array.isArray(especialidades) && especialidades.length > 0) {
            const insertEspecialidadQuery = `
                INSERT INTO medico_especialidad (id_medico, id_especialidad)
                VALUES ($1, $2);
            `;
            for (const id_esp of especialidades) {
                await client.query(insertEspecialidadQuery, [idMedico, id_esp]);
            }
        }

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Médico registrado exitosamente',
            id_medico: idMedico
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al registrar médico:', error.message);

        // 23505 = violación de restricción UNIQUE en PostgreSQL (ej. cédula o correo duplicado)
        if (error.code === '23505') {
            return res.status(409).json({
                error: 'Ya existe un registro con esa cédula, correo electrónico o número de licencia'
            });
        }

        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// 2. ACTUALIZAR un médico existente (PUT)
app.put('/api/medicos/:id', async(req, res) => {
    const { id } = req.params;
    const {
        nombres,
        apellidos,
        telefono,
        correo_electronico,
        numero_licencia,
        especialidades,
        estado
    } = req.body;

    // 1. Validar que el ID del médico sea un entero positivo
    const idMedico = Number(id);
    if (!Number.isInteger(idMedico) || idMedico <= 0) {
        return res.status(400).json({ error: 'El ID del médico no es válido' });
    }

    // 2. Validar campos obligatorios
    if (!nombres || !apellidos || !correo_electronico || !numero_licencia) {
        return res.status(400).json({
            error: 'Faltan campos obligatorios: nombres, apellidos, correo_electronico y numero_licencia'
        });
    }

    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const getPersonaQuery = 'SELECT id_persona FROM medico WHERE id_medico = $1';
        const resultPersona = await client.query(getPersonaQuery, [idMedico]);

        // Si el médico no existe, responder 404 y hacer ROLLBACK
        if (resultPersona.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'El médico no existe' });
        }

        const idPersona = resultPersona.rows[0].id_persona;

        // Paso 1: Actualizar datos en tabla persona (conservando estado actual si no se envía booleano)
        const estadoFinal = typeof estado === 'boolean' ? estado : true;
        const updatePersonaQuery = `
            UPDATE persona 
            SET nombres = $1, apellidos = $2, telefono = $3, estado = $4
            WHERE id_persona = $5;
        `;
        await client.query(updatePersonaQuery, [
            nombres.trim(),
            apellidos.trim(),
            telefono || null,
            estadoFinal,
            idPersona
        ]);

        // Paso 2: Actualizar el correo en la tabla usuario
        const updateUsuarioQuery = `
            UPDATE usuario 
            SET correo_electronico = $1
            WHERE id_persona = $2;
        `;
        await client.query(updateUsuarioQuery, [
            correo_electronico.trim().toLowerCase(),
            idPersona
        ]);

        // Paso 3: Actualizar datos del médico (Licencia)
        const updateMedicoQuery = `
            UPDATE medico 
            SET numero_licencia = $1
            WHERE id_medico = $2;
        `;
        await client.query(updateMedicoQuery, [
            numero_licencia.trim(),
            idMedico
        ]);

        // Paso 4: Sincronizar especialidades (si envían [] se limpian las anteriores)
        if (Array.isArray(especialidades)) {
            await client.query('DELETE FROM medico_especialidad WHERE id_medico = $1', [idMedico]);
            const insertEspecialidadQuery = `
                INSERT INTO medico_especialidad (id_medico, id_especialidad)
                VALUES ($1, $2);
            `;
            for (const id_esp of especialidades) {
                await client.query(insertEspecialidadQuery, [idMedico, id_esp]);
            }
        }

        await client.query('COMMIT');
        res.json({ message: 'Datos del médico actualizados correctamente' });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al actualizar médico:', error.message);

        if (error.code === '23505') {
            return res.status(409).json({
                error: 'El correo electrónico o número de licencia ya está registrado en otro usuario'
            });
        }

        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// 3. DESACTIVAR (Borrado Lógico) un médico (PATCH)
// Nota: Usamos borrado lógico cambiando el 'estado = false' en Persona porque
// el médico podría tener citas agendadas o historial clínico asociado (integridad referencial).
app.patch('/api/medicos/:id/desactivar', async(req, res) => {
    const { id } = req.params; // id_medico
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Buscar el id_persona asociado
        const getPersonaQuery = 'SELECT id_persona FROM medico WHERE id_medico = $1';
        const resultPersona = await client.query(getPersonaQuery, [id]);

        if (resultPersona.rows.length > 0) {
            const idPersona = resultPersona.rows[0].id_persona;

            // Actualizar el estado a falso
            const disableQuery = 'UPDATE persona SET estado = false WHERE id_persona = $1';
            await client.query(disableQuery, [idPersona]);
        }

        await client.query('COMMIT');
        res.json({ message: 'Médico desactivado del sistema' });

    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

app.post('/api/medicos/:id/horarios', async(req, res) => {
    const { id } = req.params;
    const { horarios } = req.body;

    // 1. VALIDACIÓN DE SOLAPAMIENTO EN MEMORIA
    if (horarios && horarios.length > 1) {
        // Agrupamos los horarios por día para comparar solo los del mismo día
        const horariosPorDia = {};
        for (const bloque of horarios) {
            if (!horariosPorDia[bloque.dia_semana]) {
                horariosPorDia[bloque.dia_semana] = [];
            }
            horariosPorDia[bloque.dia_semana].push(bloque);
        }

        // Revisamos si hay choques en cada día
        for (const dia in horariosPorDia) {
            const bloques = horariosPorDia[dia];
            for (let i = 0; i < bloques.length; i++) {
                for (let j = i + 1; j < bloques.length; j++) {
                    const b1 = bloques[i];
                    const b2 = bloques[j];

                    // Lógica de intersección de rangos de tiempo
                    if (b1.hora_inicio < b2.hora_fin && b1.hora_fin > b2.hora_inicio) {
                        return res.status(400).json({
                            error: `Conflicto de horario detectado en el día ${dia}. Los bloques no pueden superponerse.`
                        });
                    }
                }
            }
        }
    }

    // Si pasa la validación, procedemos con la transacción normal
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        await client.query('DELETE FROM horario_medico WHERE id_medico = $1', [id]);

        if (horarios && horarios.length > 0) {
            // ELIMINAMOS 'duracion' DE LA CONSULTA SQL
            const insertQuery = `
            INSERT INTO horario_medico (id_medico, dia_semana, hora_inicio, hora_fin)
            VALUES ($1, $2, $3, $4)
        `;
            for (const bloque of horarios) {
                // ELIMINAMOS EL QUINTO PARÁMETRO ($5)
                await client.query(insertQuery, [id, bloque.dia_semana, bloque.hora_inicio, bloque.hora_fin]);
            }
        }

        await client.query('COMMIT');
        res.status(200).json({ message: 'Horarios actualizados correctamente' });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al guardar horarios:', error);
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// 1. LEER - Obtener citas médicas para el panel del médico (GET)
app.get('/api/medico/citas', async(req, res) => {
    try {
        const query = `
            SELECT 
                c.id_cita as id,
                p.nombres || ' ' || p.apellidos AS paciente,
                c.fecha AS fecha,
                c.hora_inicio AS hora_inicio,
                c.hora_fin AS hora_fin,
                c.estado
            FROM cita_medica c
            INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
            INNER JOIN persona p ON pac.id_persona = p.id_persona
            ORDER BY c.fecha DESC;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener las citas médicas:', error);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// MÓDULO: CITAS MÉDICAS
// ==========================================

// Agendar una nueva cita
app.post('/api/citas', async(req, res) => {
    const { id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, observaciones } = req.body;

    try {
        const query = `
      INSERT INTO cita_medica (id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, observaciones)
      VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id_cita;
    `;
        const values = [id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, observaciones];

        const result = await pool.query(query, values);
        res.status(201).json({
            message: 'Cita agendada exitosamente',
            id_cita: result.rows[0].id_cita
        });
    } catch (error) {
        console.error('Error al agendar cita:', error.message);
        // Si el trigger salta, el mensaje "Conflicto de Agenda para este médico" llegará aquí
        res.status(400).json({ error: error.message });
    }
});

// Listar citas del día (útil para la vista del médico o recepcionista)
app.get('/api/citas/hoy', async(req, res) => {
    try {
        // Usamos CURRENT_DATE de PostgreSQL para filtrar automáticamente
        const query = `
      SELECT c.id_cita, c.hora_inicio, c.hora_fin, c.estado,
             pac_per.nombres AS paciente_nombres, pac_per.apellidos AS paciente_apellidos,
             med_per.nombres AS medico_nombres, e.nombre AS especialidad
      FROM cita_medica c
      INNER JOIN paciente p ON c.id_paciente = p.id_paciente
      INNER JOIN persona pac_per ON p.id_persona = pac_per.id_persona
      INNER JOIN medico m ON c.id_medico = m.id_medico
      INNER JOIN persona med_per ON m.id_persona = med_per.id_persona
      LEFT JOIN especialidad e ON c.id_especialidad = e.id_especialidad
      WHERE c.fecha = CURRENT_DATE
      ORDER BY c.hora_inicio;
    `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Obtener todas las citas médicas de la clínica (Para la vista de Recepcionista)
app.get('/api/citas', async(req, res) => {
    try {
        const query = `
            SELECT 
                c.id_cita AS id_cita,
                c.fecha,
                c.hora_inicio,
                c.hora_fin,
                c.estado,
                p_pac.nombres || ' ' || p_pac.apellidos AS paciente,
                p_med.nombres || ' ' || p_med.apellidos AS medico,
                c.id_medico,
                e.nombre AS especialidad
            FROM cita_medica c
            INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
            INNER JOIN persona p_pac ON pac.id_persona = p_pac.id_persona
            INNER JOIN medico med ON c.id_medico = med.id_medico
            INNER JOIN persona p_med ON med.id_persona = p_med.id_persona
            LEFT JOIN especialidad e ON c.id_especialidad = e.id_especialidad
            ORDER BY c.fecha DESC, c.hora_inicio ASC;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener todas las citas:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Actualizar cita médica (Modificar fecha u horario)
app.put('/api/citas/:id', async(req, res) => {
    const { id } = req.params;
    const { fecha, hora_inicio, hora_fin } = req.body;

    try {
        const query = `
            UPDATE cita_medica 
            SET fecha = $1, hora_inicio = $2, hora_fin = $3
            WHERE id_cita = $4
            RETURNING id_cita, fecha, hora_inicio, hora_fin;
        `;
        const values = [fecha, hora_inicio, hora_fin, id];
        const result = await pool.query(query, values);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Cita médica no encontrada' });
        }

        res.json({ message: 'Cita actualizada exitosamente', cita: result.rows[0] });
    } catch (error) {
        console.error('Error al actualizar la cita:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Obtener perfil de recepcionista por ID de usuario
app.get('/api/recepcionista/perfil/:idUsuario', async(req, res) => {
    try {
        const { idUsuario } = req.params;
        const query = `
            SELECT p.nombres, p.apellidos, p.cedula, p.telefono
            FROM recepcionista r
            INNER JOIN usuario u ON r.id_usuario = u.id_usuario
            INNER JOIN persona p ON u.id_persona = p.id_persona
            WHERE u.id_usuario = $1;
        `;
        const result = await pool.query(query, [idUsuario]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Recepcionista no encontrado" });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error al obtener perfil de recepcionista:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// ==========================================
// MÓDULO: HISTORIAL MÉDICO
// ==========================================
// Registrar historial médico y múltiples diagnósticos
app.post('/api/historial', async(req, res) => {
    const {
        id_paciente,
        id_medico,
        id_especialidad,
        id_cita,
        estatura,
        peso,
        tipo_sangre,
        presion_arterial,
        frec_cardiaca,
        temperatura,
        saturacion,
        motivo,
        antecedentes,
        observaciones,
        plan_tratamiento,
        diagnosticos // Arreglo de IDs (ej: [1, 5, 12])
    } = req.body;

    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        const insertHistorialQuery = `
      INSERT INTO historial_medico (
        id_paciente, id_medico, id_especialidad, id_cita,
        estatura, peso, tipo_sangre, presion_arterial, frec_cardiaca,
        temperatura, saturacion, motivo, antecedentes, observaciones, plan_tratamiento
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING id_historial, imc;
    `;
        const historialValues = [
            id_paciente, id_medico, id_especialidad, id_cita,
            estatura, peso, tipo_sangre, presion_arterial, frec_cardiaca,
            temperatura, saturacion, motivo, antecedentes, observaciones, plan_tratamiento
        ];

        const historialRes = await client.query(insertHistorialQuery, historialValues);
        const nuevoHistorial = historialRes.rows[0];
        if (diagnosticos && diagnosticos.length > 0) {
            const insertDiagQuery = `
        INSERT INTO historial_diagnostico (id_historial, id_diagnostico)
        VALUES ($1, $2);
      `;
            for (const id_diag of diagnosticos) {
                await client.query(insertDiagQuery, [nuevoHistorial.id_historial, id_diag]);
            }
        }
        if (id_cita) {
            await client.query(`UPDATE cita_medica SET estado = 'Finalizada' WHERE id_cita = $1`, [id_cita]);
        }

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Historial guardado exitosamente',
            id_historial: nuevoHistorial.id_historial,
            imc_calculado: nuevoHistorial.imc
        });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al guardar historial:', error.message);
        res.status(400).json({ error: error.message });
    } finally {
        client.release();
    }
});

// Obtener todos los historiales médicos con sus diagnósticos
app.get('/api/historiales', async(req, res) => {
    try {
        const query = `
            SELECT 
                h.id_historial AS id,
                p.nombres || ' ' || p.apellidos AS paciente,
                m.nombres || ' ' || m.apellidos AS medico,
                e.nombre AS especialidad,
                h.tipo_sangre,
                h.imc,
                h.motivo,
                COALESCE(
                    ARRAY_AGG(d.codigo) FILTER (WHERE d.codigo IS NOT NULL), 
                    ARRAY[]::VARCHAR[]
                ) AS diagnosticos
            FROM historial_medico h
            LEFT JOIN paciente pac ON h.id_paciente = pac.id_paciente
            LEFT JOIN persona p ON pac.id_persona = p.id_persona
            LEFT JOIN medico med ON h.id_medico = med.id_medico
            LEFT JOIN persona m ON med.id_persona = m.id_persona
            LEFT JOIN especialidad e ON h.id_especialidad = e.id_especialidad
            LEFT JOIN historial_diagnostico hd ON h.id_historial = hd.id_historial
            LEFT JOIN diagnostico d ON hd.id_diagnostico = d.id_diagnostico
            GROUP BY h.id_historial, p.nombres, p.apellidos, m.nombres, m.apellidos, e.nombre
            ORDER BY h.id_historial DESC;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener historiales:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Actualizar historial médico y sus diagnósticos
app.put('/api/historial/:id', async(req, res) => {
    const { id } = req.params;
    const {
        id_paciente,
        id_medico,
        id_especialidad,
        estatura,
        peso,
        tipo_sangre,
        presion_arterial,
        frec_cardiaca,
        temperatura,
        saturacion,
        motivo,
        antecedentes,
        observaciones,
        plan_tratamiento,
        diagnosticos
    } = req.body;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const updateQuery = `
            UPDATE historial_medico SET
                id_paciente = $1, id_medico = $2, id_especialidad = $3,
                estatura = $4, peso = $5, tipo_sangre = $6, presion_arterial = $7,
                frec_cardiaca = $8, temperatura = $9, saturacion = $10,
                motivo = $11, antecedentes = $12, observaciones = $13, plan_tratamiento = $14
            WHERE id_historial = $15
            RETURNING id_historial, imc;
        `;
        const values = [
            id_paciente, id_medico, id_especialidad, estatura, peso,
            tipo_sangre, presion_arterial, frec_cardiaca, temperatura,
            saturacion, motivo, antecedentes, observaciones, plan_tratamiento, id
        ];

        const updateRes = await client.query(updateQuery, values);
        if (updateRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Historial no encontrado' });
        }

        // Actualizar diagnósticos: eliminar los antiguos y reinsertar los nuevos
        await client.query('DELETE FROM historial_diagnostico WHERE id_historial = $1', [id]);
        if (diagnosticos && diagnosticos.length > 0) {
            const insertDiagQuery = `
                INSERT INTO historial_diagnostico (id_historial, id_diagnostico)
                VALUES ($1, $2);
            `;
            for (const id_diag of diagnosticos) {
                await client.query(insertDiagQuery, [id, id_diag]);
            }
        }

        await client.query('COMMIT');
        res.json({ message: 'Historial actualizado exitosamente', id_historial: id });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al actualizar historial:', error.message);
        res.status(400).json({ error: error.message });
    } finally {
        client.release();
    }
});

// Eliminar historial médico y sus diagnósticos asociados
app.delete('/api/historial/:id', async(req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // 1. Eliminar los registros de diagnósticos asociados en la tabla intermedia
        await client.query('DELETE FROM historial_diagnostico WHERE id_historial = $1', [id]);

        // 2. Eliminar el historial médico principal
        const deleteQuery = 'DELETE FROM historial_medico WHERE id_historial = $1 RETURNING id_historial;';
        const result = await client.query(deleteQuery, [id]);

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Historial no encontrado' });
        }

        await client.query('COMMIT');
        res.json({ message: 'Historial eliminado exitosamente', id_historial: id });

    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error al eliminar historial:', error.message);
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// ==========================================
// MÓDULO: RECEPCIONISTAS
// ==========================================
//LEER
app.get('/api/recepcionistas', async(req, res) => {
    try {
        const query = `
            SELECT 
                r.id_recepcionista as id, 
                p.cedula, 
                p.nombres, 
                p.apellidos, 
                u.correo_electronico as correo, 
                p.telefono,
                p.estado
            FROM recepcionista r
            INNER JOIN usuario u ON r.id_usuario = u.id_usuario
            INNER JOIN persona p ON u.id_persona = p.id_persona;
        `;
        const result = await pool.query(query);
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// CREAR 
app.post('/api/recepcionistas', async(req, res) => {
    const { cedula, nombres, apellidos, telefono, correo_electronico, contrasena, estado } = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(contrasena, saltRounds);

        // Modificamos la consulta para inyectar el estado ($5)
        const insertPersonaQuery = `
            INSERT INTO persona (cedula, nombres, apellidos, telefono, estado)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id_persona;
        `;
        const estadoFinal = estado !== undefined ? estado : true;
        const personaResult = await client.query(insertPersonaQuery, [cedula, nombres, apellidos, telefono, estadoFinal]);
        const idPersona = personaResult.rows[0].id_persona;

        const insertUsuarioQuery = `
            INSERT INTO usuario (id_persona, correo_electronico, contrasena, rol_usuario)
            VALUES ($1, $2, $3, $4)
            RETURNING id_usuario;
        `;
        const usuarioResult = await client.query(insertUsuarioQuery, [idPersona, correo_electronico, hashedPassword, 'Recepcionista']);
        const idUsuario = usuarioResult.rows[0].id_usuario;

        const insertRecepcionistaQuery = `
            INSERT INTO recepcionista (id_usuario)
            VALUES ($1)
            RETURNING id_recepcionista;
        `;
        const recepResult = await client.query(insertRecepcionistaQuery, [idUsuario]);
        const idRecepcionista = recepResult.rows[0].id_recepcionista;

        await client.query('COMMIT');
        res.status(201).json({ message: 'Recepcionista registrada exitosamente', id_recepcionista: idRecepcionista });

    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

//ACTUALIZAR 
app.put('/api/recepcionistas/:id', async(req, res) => {
    const { id } = req.params;
    const { nombres, apellidos, telefono, correo_electronico, estado } = req.body;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const getIdsQuery = `
            SELECT u.id_persona, r.id_usuario
            FROM recepcionista r
            INNER JOIN usuario u ON r.id_usuario = u.id_usuario
            WHERE r.id_recepcionista = $1
        `;
        const resultIds = await client.query(getIdsQuery, [id]);

        if (resultIds.rows.length === 0) throw new Error('La recepcionista no existe');
        const { id_persona, id_usuario } = resultIds.rows[0];

        // Modificamos para actualizar el estado ($4)
        const updatePersonaQuery = `
            UPDATE persona 
            SET nombres = $1, apellidos = $2, telefono = $3, estado = $4
            WHERE id_persona = $5;
        `;
        await client.query(updatePersonaQuery, [nombres, apellidos, telefono, estado, id_persona]);
        const updateUsuarioQuery = `
            UPDATE usuario 
            SET correo_electronico = $1
            WHERE id_usuario = $2;
        `;
        await client.query(updateUsuarioQuery, [correo_electronico, id_usuario]);

        await client.query('COMMIT');
        res.json({ message: 'Datos actualizados correctamente' });

    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// Eliminar
app.patch('/api/recepcionistas/:id/desactivar', async(req, res) => {
    const { id } = req.params;
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        const getPersonaQuery = `
            SELECT u.id_persona 
            FROM recepcionista r
            INNER JOIN usuario u ON r.id_usuario = u.id_usuario
            WHERE r.id_recepcionista = $1
        `;
        const resultPersona = await client.query(getPersonaQuery, [id]);

        if (resultPersona.rows.length > 0) {
            const idPersona = resultPersona.rows[0].id_persona;

            const disableQuery = 'UPDATE persona SET estado = false WHERE id_persona = $1';
            await client.query(disableQuery, [idPersona]);
        }

        await client.query('COMMIT');
        res.json({ message: 'Recepcionista desactivada del sistema' });

    } catch (error) {
        await client.query('ROLLBACK');
        res.status(500).json({ error: error.message });
    } finally {
        client.release();
    }
});

// DASHBOARD - Obtener estadísticas generales
// Endpoint de estadísticas del dashboard adaptado al rol del médico o general
app.get('/api/dashboard/estadisticas', async(req, res) => {
    try {
        // 1. Contar solo los pacientes reales (que existen en la tabla paciente)
        const queryPacientes = `SELECT COUNT(*) AS total FROM paciente;`;

        // 2. Contar solo las citas cuya fecha coincida exactamente con hoy (CURRENT_DATE)
        const queryCitasHoy = `SELECT COUNT(*) AS total FROM cita_medica WHERE fecha = CURRENT_DATE;`;

        // 3. Contar el total de especialidades activas
        const queryEspecialidades = `SELECT COUNT(*) AS total FROM especialidad;`;

        // Ejecutamos las consultas en paralelo para mayor eficiencia
        const [resPacientes, resCitas, resEspecialidades] = await Promise.all([
            pool.query(queryPacientes),
            pool.query(queryCitasHoy),
            pool.query(queryEspecialidades)
        ]);

        res.json({
            pacientesAtendidos: Number.parseInt(resPacientes.rows[0].total, 10),
            citasHoy: Number.parseInt(resCitas.rows[0].total, 10),
            especialidades: Number.parseInt(resEspecialidades.rows[0].total, 10)
        });

    } catch (error) {
        console.error('Error al obtener estadísticas del dashboard:', error);
        res.status(500).json({ error: error.message });
    }
});

// Endpoint para obtener la actividad reciente del sistema
app.get('/api/dashboard/actividad-reciente', async(req, res) => {
    try {
        // Consultamos las últimas citas creadas o agendadas en el sistema
        const query = `
            SELECT 
                'Nueva cita programada para el paciente ' || p.nombres || ' ' || p.apellidos AS descripcion,
                c.creado_en AS fecha_creacion
            FROM cita_medica c
            INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
            INNER JOIN persona p ON pac.id_persona = p.id_persona
            WHERE c.creado_en IS NOT NULL
            ORDER BY c.creado_en DESC
            LIMIT 5;
        `;

        const result = await pool.query(query);

        // Mapeamos los resultados para darles un formato de tiempo amigable (o puedes enviar la fecha)
        const actividad = result.rows.map(row => ({
            descripcion: row.descripcion,
            tiempo: new Date(row.fecha_creacion).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' - ' + new Date(row.fecha_creacion).toLocaleDateString()
        }));

        // Si no hay suficiente actividad de citas, devolvemos un mensaje por defecto o combinamos tablas
        if (actividad.length === 0) {
            actividad.push({ descripcion: 'Sistema operativo y conectado a la base de datos', tiempo: 'En línea' });
        }

        res.json(actividad);

    } catch (error) {
        console.error('Error al obtener la actividad reciente:', error);
        res.status(500).json({ error: error.message });
    }
});

// Obtener los datos del perfil del médico usando el id_usuario de la URL
app.get('/api/medico/perfil/:id_usuario', async(req, res) => {
    try {
        const { id_usuario } = req.params;

        const query = `
            SELECT 
                m.id_medico,
                p.nombres,
                p.apellidos,
                u.correo_electronico
            FROM medico m
            INNER JOIN persona p ON m.id_persona = p.id_persona
            INNER JOIN usuario u ON m.id_usuario = u.id_usuario
            WHERE u.id_usuario = $1;
        `;
        const result = await pool.query(query, [id_usuario]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Médico no encontrado' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error('Error al obtener perfil del médico:', error);
        res.status(500).json({ error: error.message });
    }
});

// Endpoint para obtener los médicos filtrados por especialidad
app.get('/api/medicos/especialidad/:id', async(req, res) => {
    try {
        const { id } = req.params;
        const query = `
            SELECT m.id_medico, per.nombres, per.apellidos 
            FROM medico m
            INNER JOIN persona per ON m.id_persona = per.id_persona
            INNER JOIN medico_especialidad me ON m.id_medico = me.id_medico
            WHERE me.id_especialidad = $1;
        `;
        const result = await pool.query(query, [id]);
        res.json(result.rows);
    } catch (error) {
        console.error('Error al obtener médicos por especialidad:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Endpoint para obtener las citas de un médico específico
app.get('/api/medico/citas/:idUsuario', async(req, res) => {
    try {
        const { idUsuario } = req.params;
        const query = `
            SELECT c.id_cita as id, p.nombres || ' ' || p.apellidos as paciente, 
                   c.fecha, c.hora_inicio, c.hora_fin, c.estado
            FROM cita_medica c
            INNER JOIN medico m ON c.id_medico = m.id_medico
            INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
            INNER JOIN persona p ON pac.id_persona = p.id_persona
            WHERE m.id_usuario = $1 AND c.estado = 'Agendada';
        `;
        const result = await pool.query(query, [idUsuario]);
        res.json(result.rows);
    } catch (error) {
        // Esto te mostrará en la consola de Node.js el motivo exacto del fallo (ej. columna no encontrada)
        console.error('DETALLE DEL ERROR SQL:', error.message);
        res.status(500).json({ error: error.message });
    }
});

// Endpoint para marcar una cita como Finalizada (Atendido)
app.patch('/api/citas/:id/atender', async(req, res) => {
    try {
        const { id } = req.params;
        const query = `UPDATE cita_medica SET estado = 'Finalizada' WHERE id_cita = $1 RETURNING id_cita`;
        const result = await pool.query(query, [id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Cita médica no encontrada' });
        }

        res.json({ message: 'Cita marcada como finalizada' });
    } catch (error) {
        console.error('Error al actualizar cita:', error.message);
        res.status(500).json({ error: 'Error en el servidor' });
    }
});

// Endpoint para marcar una cita como Cancelada
app.patch('/api/citas/:id/cancelar', async(req, res) => {
    try {
        const { id } = req.params;
        const query = `UPDATE cita_medica SET estado = 'Cancelada' WHERE id_cita = $1`;
        await pool.query(query, [id]);
        res.json({ message: 'Cita cancelada exitosamente' });
    } catch (error) {
        console.error('Error al cancelar cita:', error.message);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/pacientes/cedula/:cedula', async(req, res) => {
    try {
        const { cedula } = req.params;
        const query = `
            SELECT p.nombres, p.apellidos, p.cedula, pac.id_paciente1
            FROM paciente pac
            INNER JOIN persona p ON pac.id_persona = p.id_persona
            WHERE p.cedula = $1;
        `;
        const result = await pool.query(query, [cedula]);
        if (result.rows.length > 0) {
            res.json(result.rows[0]);
        } else {
            res.status(404).json({ error: 'Paciente no encontrado' });
        }
    } catch (error) {
        console.error('Error al buscar paciente por cédula:', error.message);
        res.status(500).json({ error: error.message });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Servidor corriendo en el puerto ${PORT}`);
});