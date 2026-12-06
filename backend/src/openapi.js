// ---------------------------------------------------------------------------
// openapi.js
// Documentación viva del microservicio.
//
// No agrega dependencias: la especificación OpenAPI se arma como un objeto
// JavaScript y Swagger UI se carga desde un CDN en el navegador.
//
//   GET /openapi.json  -> especificación OpenAPI 3.0
//   GET /docs          -> Swagger UI para probar los endpoints
// ---------------------------------------------------------------------------

const referencia = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });
const respuesta = (nombre) => ({ $ref: `#/components/responses/${nombre}` });
const json = (schema) => ({ 'application/json': { schema } });

const error = (descripcion) => ({
  description: descripcion,
  content: json(referencia('Error'))
});

const parametroQuery = (nombre, descripcion, schema = { type: 'string' }) => ({
  name: nombre,
  in: 'query',
  required: false,
  description: descripcion,
  schema
});

/** Especificación OpenAPI 3.0 que consume Swagger UI. */
export const especificacionOpenAPI = {
  openapi: '3.0.3',
  info: {
    title: 'SmartVolt Asistencia API',
    version: '1.0.0',
    description: [
      'Microservicio REST de SmartVolt Asistencia, construido con Node.js,',
      '`node:http` y SQLite. La app Android lo consume con Retrofit.',
      '',
      'La API está pensada para trabajar **offline-first**: la app guarda las',
      'marcas en Room y luego las envía en lote cuando hay conexión.'
    ].join('\n'),
    contact: {
      name: 'Equipo SmartVolt',
      url: 'https://github.com/Camila-duoc/smartvolt'
    }
  },
  servers: [
    {
      url: '/',
      description: 'Servidor actual (usa el mismo origen desde donde se abrió Swagger)'
    },
    {
      url: 'http://localhost:8080',
      description: 'Backend local'
    }
  ],
  tags: [
    { name: 'Salud', description: 'Estado del servicio' },
    { name: 'Faenas', description: 'Lugares de trabajo y geocercas' },
    { name: 'Asistencias', description: 'Marcas de entrada y salida' },
    { name: 'Horas extra', description: 'Solicitudes y aprobaciones' },
    { name: 'Usuarios', description: 'Administradores, capataces y operarios' },
    { name: 'Sincronización', description: 'Contrato que usa la app Android con Retrofit' }
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Salud'],
        summary: 'Comprobar que el servicio está vivo',
        description: 'No consulta la base de datos a propósito: debe ser rápido y barato.',
        operationId: 'obtenerSalud',
        responses: {
          200: {
            description: 'Servicio operativo',
            content: json(referencia('Salud'))
          }
        }
      }
    },

    '/api/faenas/{siteId}': {
      get: {
        tags: ['Faenas'],
        summary: 'Obtener una faena',
        operationId: 'obtenerFaena',
        parameters: [
          {
            name: 'siteId',
            in: 'path',
            required: true,
            description: 'Identificador de la faena, por ejemplo F01',
            schema: { type: 'string', example: 'F01' }
          }
        ],
        responses: {
          200: {
            description: 'Faena encontrada',
            content: json(referencia('Faena'))
          },
          404: respuesta('NoEncontrado')
        }
      },
      put: {
        tags: ['Faenas'],
        summary: 'Crear o reemplazar una faena',
        description:
          'El `siteId` se toma del path. La versión del perímetro nunca retrocede: si llega una versión menor, se conserva la guardada.',
        operationId: 'guardarFaena',
        parameters: [
          {
            name: 'siteId',
            in: 'path',
            required: true,
            description: 'Identificador de la faena',
            schema: { type: 'string', example: 'F01' }
          }
        ],
        requestBody: {
          required: true,
          content: json(referencia('FaenaInput'))
        },
        responses: {
          200: {
            description: 'Faena guardada',
            content: json(referencia('Faena'))
          },
          400: respuesta('SolicitudInvalida')
        }
      }
    },

    '/api/asistencias': {
      get: {
        tags: ['Asistencias'],
        summary: 'Listar marcas de asistencia',
        description: 'Devuelve las marcas más recientes primero. Los filtros son opcionales.',
        operationId: 'listarAsistencias',
        parameters: [
          parametroQuery('siteId', 'Filtrar por faena', { type: 'string', example: 'F01' }),
          parametroQuery('workerId', 'Filtrar por trabajador', { type: 'string', example: 'alisson' })
        ],
        responses: {
          200: {
            description: 'Listado de marcas',
            content: json({ type: 'array', items: referencia('Asistencia') })
          }
        }
      },
      post: {
        tags: ['Asistencias'],
        summary: 'Registrar una marca',
        description:
          'El id lo genera el teléfono para que la marca funcione offline. Si el id ya existe responde 409.',
        operationId: 'crearAsistencia',
        requestBody: {
          required: true,
          content: json(referencia('AsistenciaInput'))
        },
        responses: {
          201: {
            description: 'Marca creada',
            content: json(referencia('Asistencia'))
          },
          400: respuesta('SolicitudInvalida'),
          409: respuesta('Conflicto')
        }
      }
    },

    '/api/solicitudes': {
      get: {
        tags: ['Horas extra'],
        summary: 'Listar solicitudes de horas extra',
        description: 'Devuelve las solicitudes más recientes primero. Los filtros son opcionales.',
        operationId: 'listarSolicitudes',
        parameters: [
          parametroQuery('siteId', 'Filtrar por faena', { type: 'string', example: 'F01' }),
          parametroQuery('workerId', 'Filtrar por trabajador', { type: 'string', example: 'alisson' })
        ],
        responses: {
          200: {
            description: 'Listado de solicitudes',
            content: json({ type: 'array', items: referencia('Solicitud') })
          }
        }
      },
      post: {
        tags: ['Horas extra'],
        summary: 'Crear una solicitud de horas extra',
        description: 'La solicitud nace normalmente en estado PENDIENTE y luego la decide un capataz o administrador.',
        operationId: 'crearSolicitud',
        requestBody: {
          required: true,
          content: json(referencia('SolicitudInput'))
        },
        responses: {
          201: {
            description: 'Solicitud creada',
            content: json(referencia('Solicitud'))
          },
          400: respuesta('SolicitudInvalida'),
          409: respuesta('Conflicto')
        }
      }
    },

    '/api/solicitudes/{approvalId}': {
      patch: {
        tags: ['Horas extra'],
        summary: 'Aprobar, rechazar o cancelar una solicitud',
        operationId: 'decidirSolicitud',
        parameters: [
          {
            name: 'approvalId',
            in: 'path',
            required: true,
            description: 'Identificador de la solicitud',
            schema: { type: 'string', example: 'HE-2026-0001' }
          }
        ],
        requestBody: {
          required: true,
          content: json(referencia('DecisionInput'))
        },
        responses: {
          200: {
            description: 'Solicitud actualizada',
            content: json(referencia('Solicitud'))
          },
          400: respuesta('SolicitudInvalida'),
          404: respuesta('NoEncontrado')
        }
      }
    },

    '/api/usuarios': {
      get: {
        tags: ['Usuarios'],
        summary: 'Listar usuarios',
        description: 'Si se envía `siteId`, devuelve solo los usuarios de esa faena.',
        operationId: 'listarUsuarios',
        parameters: [
          parametroQuery('siteId', 'Filtrar por faena', { type: 'string', example: 'F01' })
        ],
        responses: {
          200: {
            description: 'Listado de usuarios',
            content: json({ type: 'array', items: referencia('Usuario') })
          }
        }
      },
      post: {
        tags: ['Usuarios'],
        summary: 'Crear un usuario',
        description: 'El administrador crea capataces u operarios desde el panel de la app.',
        operationId: 'crearUsuario',
        requestBody: {
          required: true,
          content: json(referencia('UsuarioInput'))
        },
        responses: {
          201: {
            description: 'Usuario creado',
            content: json(referencia('Usuario'))
          },
          400: respuesta('SolicitudInvalida'),
          409: respuesta('Conflicto')
        }
      }
    },

    '/api/usuarios/{id}': {
      get: {
        tags: ['Usuarios'],
        summary: 'Obtener un usuario por su correo o usuario',
        operationId: 'obtenerUsuario',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Correo o nombre de usuario',
            schema: { type: 'string', example: 'alisson' }
          }
        ],
        responses: {
          200: {
            description: 'Usuario encontrado',
            content: json(referencia('Usuario'))
          },
          404: respuesta('NoEncontrado')
        }
      },
      patch: {
        tags: ['Usuarios'],
        summary: 'Editar un usuario o asignarlo a un capataz',
        description:
          'El administrador asigna un operario a un capataz enviando `capatazId`. Para quitar la asignación se envía `capatazId: null`.',
        operationId: 'actualizarUsuario',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Correo o nombre de usuario del operario',
            schema: { type: 'string', example: 'alisson' }
          }
        ],
        requestBody: {
          required: true,
          content: json(referencia('UsuarioUpdateInput'))
        },
        responses: {
          200: {
            description: 'Usuario actualizado',
            content: json(referencia('Usuario'))
          },
          400: respuesta('SolicitudInvalida'),
          404: respuesta('NoEncontrado')
        }
      }
    },

    '/api/v1/usuarios': {
      post: {
        tags: ['Usuarios'],
        summary: 'Crear un usuario (ruta que usa Retrofit)',
        description:
          'Alias de `POST /api/usuarios` para que la app Android use el prefijo `/api/v1`. El cuerpo y la respuesta son iguales.',
        operationId: 'crearUsuarioV1',
        requestBody: {
          required: true,
          content: json(referencia('UsuarioInput'))
        },
        responses: {
          201: {
            description: 'Usuario creado',
            content: json(referencia('Usuario'))
          },
          400: respuesta('SolicitudInvalida'),
          409: respuesta('Conflicto')
        }
      }
    },

    '/api/v1/usuarios/{id}': {
      patch: {
        tags: ['Usuarios'],
        summary: 'Editar/asignar capataz (ruta que usa Retrofit)',
        description: 'Alias de `PATCH /api/usuarios/{id}` para la app Android.',
        operationId: 'actualizarUsuarioV1',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string', example: 'alisson' }
          }
        ],
        requestBody: {
          required: true,
          content: json(referencia('UsuarioUpdateInput'))
        },
        responses: {
          200: {
            description: 'Usuario actualizado',
            content: json(referencia('Usuario'))
          },
          400: respuesta('SolicitudInvalida'),
          404: respuesta('NoEncontrado')
        }
      }
    },

    '/api/v1/marcas/lote': {
      post: {
        tags: ['Sincronización'],
        summary: 'Enviar un lote de marcas desde Android',
        description:
          'Es idempotente: si una marca ya existe, se responde como aceptada. Así los reintentos de WorkManager no duplican registros.',
        operationId: 'enviarLote',
        requestBody: {
          required: true,
          content: json(referencia('LoteRequest'))
        },
        responses: {
          200: {
            description: 'Resultado por cada marca enviada',
            content: json(referencia('LoteResponse'))
          },
          400: respuesta('SolicitudInvalida')
        }
      }
    },

    '/api/v1/sincronizacion/configuracion': {
      get: {
        tags: ['Sincronización'],
        summary: 'Descargar la configuración para operar offline',
        description:
          'Entrega faenas, frentes, beacons y usuarios activos. La app la guarda en Room al iniciar sesión o al sincronizar.',
        operationId: 'obtenerConfiguracion',
        parameters: [
          parametroQuery(
            'desde',
            'Versión que ya tiene la app (reservado para sincronización incremental)',
            { type: 'integer', format: 'int64', example: 0 }
          )
        ],
        responses: {
          200: {
            description: 'Configuración completa',
            content: json(referencia('Configuracion'))
          }
        }
      }
    }
  },

  components: {
    responses: {
      SolicitudInvalida: error('Datos inválidos o incompletos'),
      NoEncontrado: error('El recurso no existe'),
      Conflicto: error('El recurso ya existe')
    },

    schemas: {
      Error: {
        type: 'object',
        required: ['error'],
        properties: {
          error: { type: 'string', example: 'El campo "name" es obligatorio' }
        }
      },

      Salud: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', example: 'ok' }
        }
      },

      Faena: {
        type: 'object',
        required: [
          'siteId', 'name', 'address', 'latitude', 'longitude',
          'radiusMeters', 'perimeterVersion', 'active'
        ],
        properties: {
          siteId: { type: 'string', example: 'F01' },
          name: { type: 'string', example: 'Faena Costanera Norte' },
          address: { type: 'string', example: 'Costanera Norte, Santiago' },
          latitude: { type: 'number', format: 'double', example: -33.418 },
          longitude: { type: 'number', format: 'double', example: -70.605 },
          radiusMeters: { type: 'number', example: 180 },
          perimeterVersion: { type: 'integer', example: 1 },
          active: { type: 'boolean', example: true }
        }
      },

      FaenaInput: {
        type: 'object',
        required: ['name', 'address', 'latitude', 'longitude', 'radiusMeters'],
        properties: {
          name: { type: 'string', example: 'Faena Costanera Norte' },
          address: { type: 'string', example: 'Costanera Norte, Santiago' },
          latitude: { type: 'number', example: -33.418 },
          longitude: { type: 'number', example: -70.605 },
          radiusMeters: { type: 'number', example: 180 },
          perimeterVersion: { type: 'integer', example: 1 },
          active: { type: 'boolean', example: true }
        }
      },

      Asistencia: {
        type: 'object',
        required: ['id', 'workerId', 'siteId', 'timestampMillis', 'type', 'syncState'],
        properties: {
          id: { type: 'string', example: 'a1b2c3d4-0001' },
          workerId: { type: 'string', example: 'alisson' },
          siteId: { type: 'string', example: 'F01' },
          timestampMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          type: { type: 'string', enum: ['CHECK_IN', 'CHECK_OUT'], example: 'CHECK_IN' },
          latitude: { type: 'number', nullable: true, example: -33.4181 },
          longitude: { type: 'number', nullable: true, example: -70.6052 },
          accuracyMeters: { type: 'number', nullable: true, example: 5 },
          beaconId: { type: 'string', nullable: true, example: 'BEACON-01' },
          rssi: { type: 'integer', nullable: true, example: -62 },
          mockSignal: { type: 'boolean', example: false },
          syncState: { type: 'string', example: 'SYNCED' },
          estado: { type: 'string', nullable: true, example: 'VALIDA' },
          motivo: { type: 'string', nullable: true, example: '' },
          hashPrevio: { type: 'string', nullable: true, example: 'GENESIS' },
          hash: { type: 'string', nullable: true, example: '9f2c...' },
          elapsedRealtimeMs: { type: 'integer', format: 'int64', nullable: true, example: 5000 }
        }
      },

      AsistenciaInput: {
        type: 'object',
        required: ['id', 'workerId', 'siteId', 'timestampMillis', 'type'],
        properties: {
          id: { type: 'string', example: 'a1b2c3d4-0001' },
          workerId: { type: 'string', example: 'alisson' },
          siteId: { type: 'string', example: 'F01' },
          timestampMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          type: { type: 'string', enum: ['CHECK_IN', 'CHECK_OUT'], example: 'CHECK_IN' },
          latitude: { type: 'number', nullable: true, example: -33.4181 },
          longitude: { type: 'number', nullable: true, example: -70.6052 },
          accuracyMeters: { type: 'number', nullable: true, example: 5 },
          beaconId: { type: 'string', nullable: true, example: 'BEACON-01' },
          rssi: { type: 'integer', nullable: true, example: -62 },
          mockSignal: { type: 'boolean', example: false },
          syncState: { type: 'string', example: 'SYNCED' }
        }
      },

      Solicitud: {
        type: 'object',
        required: [
          'approvalId', 'workerId', 'siteId', 'dateMillis',
          'authorizedStartMillis', 'authorizedEndMillis', 'approverRole',
          'approverId', 'status', 'reason', 'createdAtMillis'
        ],
        properties: {
          approvalId: { type: 'string', example: 'HE-2026-0001' },
          workerId: { type: 'string', example: 'alisson' },
          siteId: { type: 'string', example: 'F01' },
          dateMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          authorizedStartMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          authorizedEndMillis: { type: 'integer', format: 'int64', example: 1764810000000 },
          approverRole: { type: 'string', example: 'CAPATAZ' },
          approverId: { type: 'string', example: 'cristopher' },
          status: {
            type: 'string',
            enum: ['PENDIENTE', 'APROBADA', 'RECHAZADA', 'CANCELADA'],
            example: 'PENDIENTE'
          },
          reason: { type: 'string', example: 'Terminar vaciado de hormigón' },
          decisionNote: { type: 'string', nullable: true, example: null },
          createdAtMillis: { type: 'integer', format: 'int64', example: 1764800000000 }
        }
      },

      SolicitudInput: {
        type: 'object',
        required: [
          'approvalId', 'workerId', 'siteId', 'dateMillis',
          'authorizedStartMillis', 'authorizedEndMillis', 'approverRole',
          'approverId', 'reason'
        ],
        properties: {
          approvalId: { type: 'string', example: 'HE-2026-0001' },
          workerId: { type: 'string', example: 'alisson' },
          siteId: { type: 'string', example: 'F01' },
          dateMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          authorizedStartMillis: { type: 'integer', format: 'int64', example: 1764800000000 },
          authorizedEndMillis: { type: 'integer', format: 'int64', example: 1764810000000 },
          approverRole: { type: 'string', example: 'CAPATAZ' },
          approverId: { type: 'string', example: 'cristopher' },
          status: {
            type: 'string',
            enum: ['PENDIENTE', 'APROBADA', 'RECHAZADA', 'CANCELADA'],
            default: 'PENDIENTE'
          },
          reason: { type: 'string', example: 'Terminar vaciado de hormigón' },
          decisionNote: { type: 'string', nullable: true },
          createdAtMillis: { type: 'integer', format: 'int64' }
        }
      },

      DecisionInput: {
        type: 'object',
        required: ['status', 'approverId'],
        properties: {
          status: {
            type: 'string',
            enum: ['PENDIENTE', 'APROBADA', 'RECHAZADA', 'CANCELADA'],
            example: 'APROBADA'
          },
          approverId: { type: 'string', example: 'cristopher' },
          decisionNote: { type: 'string', nullable: true, example: 'Autorizado' }
        }
      },

      Usuario: {
        type: 'object',
        required: ['id', 'codigo', 'nombre', 'rol', 'faenaId', 'pin'],
        properties: {
          id: { type: 'string', example: 'alisson', description: 'Correo o usuario para iniciar sesión.' },
          codigo: {
            type: 'string',
            example: 'OP-0001',
            description: 'ID secuencial generado por el servidor. No se usa para iniciar sesión.'
          },
          nombre: { type: 'string', example: 'Alisson' },
          rol: {
            type: 'string',
            enum: ['ADMIN', 'CAPATAZ', 'SUPERVISOR', 'OPERARIO'],
            example: 'OPERARIO'
          },
          faenaId: { type: 'string', example: 'F01' },
          frenteId: { type: 'string', nullable: true, example: 'F01-A' },
          capatazId: {
            type: 'string',
            nullable: true,
            example: 'cristopher',
            description: 'Correo/usuario del capataz al que está asignado el operario.'
          },
          deviceId: { type: 'string', nullable: true, example: 'DEV-OPERARIO' },
          pin: { type: 'string', example: '1357' },
          active: { type: 'boolean', example: true }
        }
      },

      UsuarioInput: {
        type: 'object',
        required: ['id', 'nombre', 'rol', 'faenaId', 'pin'],
        properties: {
          id: {
            type: 'string',
            minLength: 3,
            example: 'juan.perez@gmail.com',
            description: 'Correo o nombre de usuario; se guarda en minúsculas y sirve para iniciar sesión.'
          },
          nombre: { type: 'string', example: 'Juan Pérez' },
          rol: {
            type: 'string',
            enum: ['ADMIN', 'CAPATAZ', 'SUPERVISOR', 'OPERARIO'],
            example: 'OPERARIO'
          },
          faenaId: { type: 'string', example: 'F01' },
          frenteId: { type: 'string', nullable: true, example: 'F01-A' },
          capatazId: {
            type: 'string',
            nullable: true,
            example: 'cristopher',
            description: 'Opcional: capataz al que se asigna el operario.'
          },
          deviceId: { type: 'string', nullable: true, example: 'DEV-OPERARIO' },
          pin: {
            type: 'string',
            pattern: '^\\d{4}$',
            example: '1357',
            description: 'Clave numérica de 4 dígitos.'
          }
        }
      },

      UsuarioUpdateInput: {
        type: 'object',
        properties: {
          nombre: { type: 'string', example: 'Alisson Pérez' },
          frenteId: { type: 'string', nullable: true, example: 'F01-B' },
          capatazId: {
            type: 'string',
            nullable: true,
            example: 'cristopher',
            description: 'Asigna el operario a un capataz. `null` quita la asignación.'
          },
          pin: { type: 'string', pattern: '^\\d{4}$', example: '1357' },
          active: { type: 'boolean', example: true }
        }
      },

      Frente: {
        type: 'object',
        required: ['id', 'faenaId', 'nombre'],
        properties: {
          id: { type: 'string', example: 'F01-A' },
          faenaId: { type: 'string', example: 'F01' },
          nombre: { type: 'string', example: 'Frente A' }
        }
      },

      Beacon: {
        type: 'object',
        required: ['uuid', 'major', 'minor', 'faenaId', 'rssiMinimo'],
        properties: {
          uuid: { type: 'string', example: '00000000-0000-0000-0000-000000000001' },
          major: { type: 'integer', example: 1 },
          minor: { type: 'integer', example: 1 },
          faenaId: { type: 'string', example: 'F01' },
          frenteId: { type: 'string', nullable: true, example: 'F01-A' },
          rssiMinimo: { type: 'integer', example: -80 }
        }
      },

      FaenaConfig: {
        type: 'object',
        required: ['id', 'nombre', 'tipoPerimetro', 'centroLat', 'centroLon'],
        properties: {
          id: { type: 'string', example: 'F01' },
          nombre: { type: 'string', example: 'Faena Costanera Norte' },
          tipoPerimetro: { type: 'string', enum: ['CIRCULO'], example: 'CIRCULO' },
          centroLat: { type: 'number', example: -33.418 },
          centroLon: { type: 'number', example: -70.605 },
          radioM: { type: 'number', nullable: true, example: 180 }
        }
      },

      Configuracion: {
        type: 'object',
        required: ['faenas', 'frentes', 'beacons', 'usuarios', 'version'],
        properties: {
          faenas: { type: 'array', items: referencia('FaenaConfig') },
          frentes: { type: 'array', items: referencia('Frente') },
          beacons: { type: 'array', items: referencia('Beacon') },
          usuarios: { type: 'array', items: referencia('Usuario') },
          version: { type: 'integer', example: 1 }
        }
      },

      LecturaBle: {
        type: 'object',
        required: ['uuid', 'rssiPromedio', 'muestras'],
        properties: {
          uuid: { type: 'string', example: 'BEACON-01' },
          rssiPromedio: { type: 'integer', example: -62 },
          muestras: { type: 'integer', example: 4 }
        }
      },

      MarcaLote: {
        type: 'object',
        required: ['id', 'usuarioId', 'faenaId', 'tipo', 'timestampUtc'],
        properties: {
          id: { type: 'string', example: 'a1b2c3d4-0001' },
          usuarioId: { type: 'string', example: 'alisson' },
          faenaId: { type: 'string', example: 'F01' },
          tipo: { type: 'string', enum: ['CHECK_IN', 'CHECK_OUT'], example: 'CHECK_IN' },
          timestampUtc: { type: 'integer', format: 'int64', example: 1764800000000 },
          lat: { type: 'number', nullable: true, example: -33.4181 },
          lon: { type: 'number', nullable: true, example: -70.6052 },
          accuracy: { type: 'number', nullable: true, example: 5 },
          estadoCliente: { type: 'string', example: 'VALIDA' },
          motivo: { type: 'string', example: '' },
          hashPrevio: { type: 'string', example: 'GENESIS' },
          hash: { type: 'string', example: '9f2c...' },
          elapsedRealtimeMs: { type: 'integer', format: 'int64', example: 5000 },
          lecturas: { type: 'array', items: referencia('LecturaBle') }
        }
      },

      LoteRequest: {
        type: 'object',
        required: ['marcas'],
        properties: {
          deviceId: { type: 'string', nullable: true, example: 'DEV-OPERARIO' },
          marcas: { type: 'array', items: referencia('MarcaLote') }
        }
      },

      ResultadoMarca: {
        type: 'object',
        required: ['id', 'aceptada'],
        properties: {
          id: { type: 'string', example: 'a1b2c3d4-0001' },
          aceptada: { type: 'boolean', example: true },
          estadoServidor: { type: 'string', example: 'ENVIADA' },
          error: { type: 'string', nullable: true, example: null }
        }
      },

      LoteResponse: {
        type: 'object',
        required: ['resultados'],
        properties: {
          resultados: { type: 'array', items: referencia('ResultadoMarca') }
        }
      }
    }
  }
};

/** Página HTML que monta Swagger UI apuntando a /openapi.json. */
export function htmlSwagger() {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SmartVolt Asistencia API - Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"
        onerror="this.onerror=null;this.href='https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css';" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *::before, *::after { box-sizing: inherit; }
    body { margin: 0; background: #fafafa; }
    .swagger-ui .topbar { display: none; }
    .swagger-ui .info .title { color: #1d4ed8; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    // Si unpkg está bloqueado (por adblock, DNS o red corporativa), se carga
    // la misma versión desde jsDelivr antes de inicializar Swagger UI.
    if (!window.SwaggerUIBundle) {
      document.write('<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"><\/script>');
    }
  </script>
  <script>
    window.ui = SwaggerUIBundle({
      url: '/openapi.json',
      dom_id: '#swagger-ui',
      deepLinking: true,
      displayRequestDuration: true,
      filter: true,
      presets: [SwaggerUIBundle.presets.apis],
      layout: 'BaseLayout'
    });
  </script>
</body>
</html>`;
}
