# 001 · Tareas

Rama: `feature/RF-01-autenticacion-usuarios` · una PR.

## Contratos
- [x] T101 Esquemas zod en `packages/shared`: login, sesión, usuario, alta, edición, listado paginado y activación.

## Backend
- [x] T102 Modelo `User`, `RefreshToken`, `ActivationToken` y migración.
- [x] T103 Servicio de contraseñas (argon2id) y de tokens opacos (aleatorio + SHA-256).
- [x] T104 `AuthModule`: login, refresh con rotación y detección de reutilización, logout, activación, `me`.
- [x] T105 Límite de intentos de inicio de sesión (AC-001-03).
- [x] T106 Guardas globales `JwtAuthGuard` y `RolesGuard`, decoradores `@Public`, `@Roles`, `@CurrentUser`.
- [x] T107 `UsersModule`: listado, detalle con reglas de visibilidad, alta, edición, desactivación, reactivación y enlace de activación.
- [x] T108 Seed con administrador, entrenador y clientes ficticios.
- [x] T109 Pruebas de integración para AC-001-01 a AC-001-14 y AC-001-16.

## Frontend
- [x] T110 Componentes base (botón, campo, tarjeta, insignia, diálogo, tabla).
- [x] T111 Sesión: store, refresco automático y protección de rutas.
- [x] T112 Pantallas de inicio de sesión y activación de cuenta.
- [x] T113 Layout con navegación por rol.
- [x] T114 Gestión de usuarios: listado con búsqueda, filtro y paginación; alta con enlace de activación; edición; desactivación.
- [x] T115 Pruebas de componentes del formulario de acceso y del listado.

## Ajuste posterior (iteración 4)
- [x] T116 Margen de 30 s para un token recién rotado si la sesión sigue abierta (AC-001-05), con pruebas: respuesta
  perdida, dos pestañas a la vez y sesión cerrada.

## Fuera de esta PR
- AC-001-15 (envío del correo de activación, *Could*): se deja para el final si hay tiempo. Mientras, el administrador copia el enlace (AC-001-16).
