# Plan: Migrar cano-template a v2.0

## Objetivo

Migrar el proyecto de ejemplo `cano-template` del framework v1.x al nuevo framework v2.0 con ES Modules y TypeScript, validando que todos los paquetes migrados funcionan correctamente.

---

## Análisis del Estado Actual

### Estructura del Template
```
cano-template/
├── server.js                    # Entry point (Babel)
├── package.json                 # Deps v1.x + Babel 6
├── .babelrc                     # Config Babel 6
├── config/
│   ├── cubes.js                 # Lista de cubos
│   ├── database.js              # Config MongoDB
│   ├── middlewares.js           # Middlewares Koa
│   ├── web.js                   # Puerto, env
│   ├── cors.js                  # Config CORS
│   ├── error.js                 # Config errores
│   └── log.js                   # Logger
└── api/
    ├── controllers/             # 1 archivo
    ├── services/                # 3 archivos
    ├── policies/                # 3 archivos
    ├── routers/                 # 1 archivo
    ├── models/                  # 1 archivo (User.js)
    ├── strategies/              # 3 archivos
    └── errors/                  # 3 archivos
```

### Dependencias Actuales (v1.x)
- cano-koa: ^1.1.2
- cano-cube-*: ^1.0.0 / ^2.0.0
- mongoose-model-class: ^2.0.1
- koa-router: ^7.4.0
- Babel 6 (transpilación)

---

## Tareas de Migración

### Fase 1: Configuración Base

1. **Mover template a examples/**
   - Renombrar `cano-template/` → `examples/basic-app/`
   - Estructura más clara para el monorepo

2. **Actualizar package.json**
   - Agregar `"type": "module"`
   - Cambiar `"engines": { "node": ">=18.0.0" }`
   - Actualizar dependencias a workspace:*
   - Eliminar Babel y dependencias de dev relacionadas
   - Actualizar scripts (sin babel-node)

3. **Eliminar archivos Babel**
   - Eliminar `.babelrc`
   - El código usará ESM nativo

### Fase 2: Migrar Código a ES Modules

4. **Migrar server.js → server.ts**
   - Convertir `module.exports` → `export default`
   - Agregar `import.meta.dirname` para __dirname en ESM
   - Mantener estructura simple

5. **Migrar config/*.js → config/*.ts**
   - `cubes.ts`: Cambiar imports y export
   - `database.ts`: Actualizar opciones Mongoose (quitar deprecadas)
   - `middlewares.ts`: Actualizar imports
   - `web.ts`, `cors.ts`, `log.ts`, `error.ts`: Convertir exports

6. **Migrar api/models/*.js → api/models/*.ts**
   - Agregar interfaces para documentos
   - Cambiar `beforeSave(doc, next)` → `async beforeSave(doc)`
   - Quitar llamadas a `next()`
   - Usar `MongooseModelClass` con genéricos

7. **Migrar api/controllers/*.js → api/controllers/*.ts**
   - Convertir exports
   - Agregar tipos para ctx

8. **Migrar api/services/*.js → api/services/*.ts**
   - Convertir exports

9. **Migrar api/policies/*.js → api/policies/*.ts**
   - Convertir exports
   - Tipos para middleware

10. **Migrar api/routers/*.js → api/routers/*.ts**
    - Cambiar `import Router from 'koa-router'` → `import Router from '@koa/router'`
    - Convertir exports

11. **Migrar api/strategies/*.js → api/strategies/*.ts**
    - Agregar método estático `options()` si usa nombre
    - Convertir exports

12. **Migrar api/errors/*.js → api/errors/*.ts**
    - Convertir exports (estructura igual)

### Fase 3: Configuración TypeScript

13. **Crear tsconfig.json**
    - Extender del base del monorepo
    - Configurar paths

14. **Instalar dependencias de tipos**
    - @types/koa
    - @types/node
    - Otros según necesidad

### Fase 4: Testing

15. **Instalar dependencias**
    ```bash
    cd examples/basic-app
    pnpm install
    ```

16. **Verificar compilación TypeScript**
    ```bash
    pnpm exec tsc --noEmit
    ```

17. **Ejecutar aplicación**
    ```bash
    # Requiere MongoDB local o en Docker
    docker run -d -p 27017:27017 mongo:7
    pnpm start
    ```

18. **Probar endpoints**
    - GET /health
    - POST /auth/sign-in
    - GET /users (con auth)

---

## Archivos a Modificar

| Archivo Original | Archivo Nuevo | Cambios |
|------------------|---------------|---------|
| cano-template/ | examples/basic-app/ | Mover |
| package.json | package.json | ESM + deps v2 |
| .babelrc | (eliminar) | - |
| server.js | server.ts | ESM + tipos |
| config/*.js | config/*.ts | ESM + tipos |
| api/models/User.js | api/models/User.ts | Async hooks + tipos |
| api/controllers/*.js | api/controllers/*.ts | ESM |
| api/services/*.js | api/services/*.ts | ESM |
| api/policies/*.js | api/policies/*.ts | ESM |
| api/routers/*.js | api/routers/*.ts | @koa/router |
| api/strategies/*.js | api/strategies/*.ts | ESM |
| api/errors/*.js | api/errors/*.ts | ESM |

---

## Validación Final

- [ ] `pnpm install` sin errores
- [ ] `pnpm exec tsc --noEmit` sin errores de tipos
- [ ] Servidor inicia correctamente
- [ ] Cubos se cargan en orden correcto
- [ ] Modelo User se conecta a MongoDB
- [ ] Autenticación funciona (JWT/Local)
- [ ] CRUD de usuarios funciona

---

## Riesgos y Consideraciones

1. **MongoDB requerido** - Necesita instancia de MongoDB para testing
2. **Dependencias externas** - `search-service-mongoose` puede necesitar actualización
3. **Globals** - El template usa globals (UserError, etc.) que deben funcionar
4. **ESM en runtime** - ts-node o tsx necesario para desarrollo

---

## Estimación

- Fase 1 (Config): ~15 min
- Fase 2 (Código): ~45 min
- Fase 3 (TS): ~10 min
- Fase 4 (Testing): ~20 min
- **Total**: ~1.5 horas

---

## Comando Ralph Loop

Una vez aprobado el plan, ejecutar:
```
/ralph-loop
```

Con las siguientes tareas:
1. Mover cano-template a examples/basic-app
2. Actualizar package.json para ESM y deps v2
3. Eliminar .babelrc
4. Migrar server.js a TypeScript
5. Migrar archivos de config a TypeScript
6. Migrar modelo User con async hooks
7. Migrar controllers, services, policies
8. Migrar routers con @koa/router
9. Migrar strategies y errors
10. Crear tsconfig.json
11. Instalar dependencias y verificar tipos
12. Probar ejecución del servidor
