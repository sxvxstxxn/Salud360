export interface Paciente {
  // Campos generados por la base de datos (Opcionales '?' porque al crear un paciente nuevo aún no existen)
  id_paciente?: number;
  id_persona?: number;
  estado?: boolean; // Por defecto es 'true' en tu BD, no es obligatorio enviarlo

  // Datos de la tabla Persona
  cedula: string;
  nombres: string;
  apellidos: string;
  telefono: string;

  // Datos de la tabla Paciente
  fecha_nacimiento: string; // Se maneja como string (YYYY-MM-DD) para compatibilidad con el input type="date" de HTML
  sexo: 'M' | 'F'; // Tipado estricto: solo acepta estos dos valores
  direccion: string;
}