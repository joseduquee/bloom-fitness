# 001 · Plan técnico

## Modelo de datos

```prisma
enum Role { ADMIN TRAINER CLIENT }

model User {
  id, centerId → Center
  email          (único, en minúsculas)
  passwordHash?  (argon2id; null hasta activar la cuenta)
  firstName, lastName, alias?   (el alias es lo que verá la pantalla de sala)
  role, isActive, lastLoginAt?
}

model RefreshToken {
  id, userId → User, familyId
  tokenHash      (SHA-256, único)
  expiresAt, revokedAt?, createdAt
}

model ActivationToken {
  id, userId → User
  tokenHash      (SHA-256, único)
  expiresAt, usedAt?, createdAt
}
```

Estado derivado del usuario (no se guarda): `PENDING` (sin contraseña), `ACTIVE`, `INACTIVE`.

## Tokens

| Token       | Formato                         | Duración | Dónde vive                                  |
|-------------|---------------------------------|----------|---------------------------------------------|
| Acceso      | JWT HS256 `{ sub, role, centerId }` | 15 min | Memoria del navegador; cabecera `Authorization: Bearer` |
| Refresco    | 32 bytes aleatorios (base64url) | 7 días   | Cookie `bloom_rt` `httpOnly`, `SameSite=Strict`, `Path=/auth`, `Secure` en producción |
| Activación  | 32 bytes aleatorios (base64url) | 72 h     | Enlace `WEB_URL/activar?token=…`            |

**Rotación con detección de reutilización** (AC-001-04, AC-001-05). Cada inicio de sesión abre una *familia*.
Al refrescar, el token usado se revoca y se emite otro de la misma familia. Si llega un token ya revocado,
alguien lo ha copiado: se revocan todos los tokens del usuario y se responde 401.

*Ajuste (iteración 4, al medir la calidad).* Un token recién rotado sigue valiendo **30 s** si la sesión sigue
viva, es decir, si queda un token activo en su familia. Sin este margen, una respuesta perdida cerraba todas
las sesiones del usuario: por ejemplo, al cerrar la pestaña mientras se renovaba (Lighthouse lo provocaba al
terminar cada auditoría) o cuando dos pestañas renovaban a la vez. Dentro del margen se retira el sucesor y se
emite otro de la misma familia. Fuera del margen, o con la sesión ya cerrada, se mantiene la detección de
reutilización. Es el mismo criterio que el *reuse interval* de Auth0 o el *grace period* de Okta. El precio es
que un token robado solo se podría usar en esos 30 s, y únicamente mientras la sesión siga abierta.

**Límite de intentos** (AC-001-03): ventana deslizante en memoria por `IP + correo`, 5 fallos en 15 min.
Es suficiente con una sola instancia del API; con varias habría que moverlo a Redis (anotado como limitación).

## Autorización

- `JwtAuthGuard` global: toda ruta exige token salvo las marcadas con `@Public()`. Comprueba también que el usuario
  sigue activo, para que desactivar surta efecto inmediato (AC-001-12).
- `RolesGuard` global con el decorador `@Roles(...)`.
- Las comprobaciones de propiedad (un cliente solo ve sus datos) se hacen en el servicio y responden 404 (AC-001-09).

## API

| Método y ruta                         | Acceso                  | Descripción |
|---------------------------------------|-------------------------|-------------|
| `POST /auth/login`                    | Público                 | Devuelve `{ accessToken, user }` y fija la cookie |
| `POST /auth/refresh`                  | Público (cookie)        | Rota el token y devuelve `{ accessToken, user }` |
| `POST /auth/logout`                   | Público (cookie)        | Revoca el token y borra la cookie |
| `POST /auth/activate`                 | Público                 | `{ token, password }` fija la contraseña |
| `GET /auth/me`                        | Autenticado             | Usuario actual |
| `GET /users`                          | ADMIN, TRAINER          | Búsqueda, filtro por rol, paginación. El entrenador solo ve clientes |
| `GET /users/:id`                      | ADMIN, TRAINER, CLIENT  | El cliente solo a sí mismo; el entrenador solo clientes |
| `POST /users`                         | ADMIN                   | Alta. Devuelve el usuario y el enlace de activación |
| `PATCH /users/:id`                    | ADMIN                   | Edición |
| `POST /users/:id/deactivate`          | ADMIN                   | Desactiva y revoca sus sesiones |
| `POST /users/:id/reactivate`          | ADMIN                   | Reactiva |
| `POST /users/:id/activation-link`     | ADMIN                   | Genera un enlace nuevo (invalida los anteriores) |

Un administrador no puede desactivarse a sí mismo ni quitarse el rol de administrador.

## Variables de entorno nuevas

| Variable               | Ejemplo                    |
|------------------------|----------------------------|
| `JWT_ACCESS_SECRET`    | cadena aleatoria de ≥ 32 caracteres |
| `JWT_ACCESS_TTL_SECONDS` | `900`                    |
| `REFRESH_TTL_DAYS`     | `7`                        |
| `WEB_URL`              | `http://localhost:5173`    |

## Frontend

- Sesión en un *store* de Zustand: el token de acceso solo en memoria. Al cargar la aplicación se llama a
  `/auth/refresh` para recuperar la sesión desde la cookie.
- `apiFetch` añade el token y, ante un 401, intenta refrescar una vez y repite la petición.
- Rutas: `/login`, `/activar`, y bajo el layout protegido `/inicio`, `/usuarios`, `/usuarios/$userId`.
  La navegación se adapta al rol.
- Formularios con React Hook Form y los mismos esquemas zod que valida el API.
