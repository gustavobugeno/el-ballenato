# El Ballenato

El Ballenato prioriza la calidad de sus productos del mar y el servicio gourmet. Este prototipo digitaliza el registro de inventario para facilitar el control de existencias, movimientos y vencimientos.

## Caso de negocio

### 1. Entendimiento del negocio y situación actual

La gestión de inventario se realiza manualmente. Como una sola persona administra varias áreas críticas del negocio, contar y cuadrar el stock en papel consume tiempo y aumenta el riesgo de diferencias entre las existencias registradas y las reales. El seguimiento manual también dificulta controlar los productos perecibles y sus fechas de vencimiento.

### 2. Objetivo de la propuesta

Diseñar y desarrollar un prototipo funcional de gestión de inventario, adaptado a la operación de El Ballenato, que permita registrar, actualizar y consultar existencias de forma rápida y sencilla.

### 3. Solución propuesta

El sistema centraliza productos, entradas, salidas, ajustes de stock, lotes y vencimientos. El inventario puede incluir productos a granel, frescos, congelados o platos preparados. Se registran mediante nombre, descripción, unidad de medida y lotes; el prototipo no utiliza categorías ni un campo separado para clasificar su naturaleza.

La interfaz es responsiva y permite registrar movimientos desde dispositivos móviles. El dashboard muestra niveles de stock, productos críticos, vencimientos y movimientos recientes para apoyar el control y la reposición.

### 4. Beneficios esperados

- **Ahorro de tiempo:** reducir el conteo y cuadratura manual del inventario.
- **Reducción de mermas:** mejorar la rotación y el seguimiento de productos perecibles.
- **Decisiones de compra:** consultar existencias y niveles mínimos antes de reponer productos.
- **Menor carga mental:** mantener los datos del inventario centralizados, en vez de depender de apuntes y recordatorios.

Estos son beneficios esperados del prototipo; no representan resultados medidos.

## Stack

- Frontend: React, Vite, React Router DOM, Axios, Tailwind CSS, SweetAlert2 y Recharts.
- Backend: Python, Django, Django REST Framework y Django ORM; fechas y horas en `America/Santiago`.
- Base de datos: PostgreSQL en Neon.
- Despliegue: frontend en Vercel, API en Render y PostgreSQL administrado en Neon.

## Alojamiento en producción

- **Frontend (Vercel):** [el-ballenato-inventario.vercel.app](https://el-ballenato-inventario.vercel.app). El proyecto usa `frontend` como directorio raíz, `npm run build` para compilar y `dist` como salida.
- **Backend (Render):** [el-ballenato-api.onrender.com](https://el-ballenato-api.onrender.com). La API está bajo `/api` y el health check es `/health`.
- **Base de datos (Neon):** PostgreSQL. La aplicación se conecta desde el backend mediante la variable `DATABASE_URL` configurada en Render; no se deben publicar credenciales ni cadenas de conexión en este README.

El servicio gratuito de Render puede suspenderse tras períodos de inactividad y tardar en responder al primer acceso. La base de datos de producción actualmente no contiene productos.

## Estructura principal

```text
El Ballenato/
├── backend/
│   ├── config/                  # Configuración, URLconf, WSGI y ASGI de Django
│   ├── inventory/
│   │   ├── migrations/

│   │   ├── models.py
│   │   ├── serializers.py
│   │   ├── services.py
│   │   ├── views.py
│   │   └── urls.py
│   ├── manage.py
│   └── requirements.txt
├── frontend/
└── render.yaml
```

## Desarrollo local en Windows

Requisitos: Python 3.12 y Node.js 20 o superior.

### Django + PostgreSQL

1. Crea una base PostgreSQL en Neon y copia la URL de conexión. Django usa `DATABASE_URL`; en local también puedes omitirla y Django utilizará SQLite para desarrollo.
2. Desde PowerShell:

   ```powershell
   cd backend
   py -3.12 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   Copy-Item .env.example .env
   pip install -r requirements.txt
   ```

3. Completa `SECRET_KEY`, `DATABASE_URL` y `FRONTEND_URL` en `backend/.env`, luego prepara la base:

   ```powershell
   python manage.py migrate
   python manage.py createsuperuser
   python manage.py runserver 8000
   ```

   Crea la cuenta administradora cuando Django lo solicite; no existe una contraseña inicial compartida. La API queda en `http://localhost:8000/api`; el health check es `http://localhost:8000/health`.

### Frontend

En otra terminal:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

`frontend/.env` usa `VITE_API_URL=http://localhost:8000/api` por defecto.

## API REST

Los endpoints conservan el contrato utilizado por el frontend:

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/auth/csrf` | Obtiene el token CSRF para iniciar sesión |
| POST | `/api/auth/login` | Inicia sesión con la cuenta administradora |
| GET | `/api/auth/session` | Consulta la sesión activa |
| POST | `/api/auth/logout` | Cierra la sesión |
| GET | `/api/products` | Lista; acepta `search`, `status=low\|expired\|expiring` |
| GET | `/api/products/:id` | Detalle |
| POST | `/api/products` | Crear producto sin stock inicial |
| PUT | `/api/products/:id` | Actualizar |
| DELETE | `/api/products/:id` | Eliminar si no tiene lotes ni movimientos |
| GET | `/api/movements` | Historial; acepta `productId`, `type`, `limit`, `offset`, `fechaDesde`, `fechaHasta` |
| POST | `/api/movements` | Registrar entrada, salida o ajuste auditado |
| PATCH | `/api/movements/:id` | Editar cantidad con comentario obligatorio y registrar auditoría |
| DELETE | `/api/movements/:id` | Anular con motivo obligatorio, revertir stock y conservar el registro |
| GET | `/api/dashboard/stats` | Totales, alertas, gráficos y últimos movimientos |

Los productos tienen descripción, pero no se clasifican por categoría. El stock y las fechas de ingreso/caducidad corresponden a sus lotes. Registrar una entrada crea un lote; las salidas y los ajustes de reducción descuentan primero los lotes con vencimiento más próximo (FEFO). Los ajustes aceptan cantidades firmadas: positivas para aumentar y negativas para reducir. Cada movimiento conserva el responsable y la observación para auditoría. Las ediciones guardan la cantidad anterior y nueva junto con un comentario obligatorio. Las anulaciones también requieren un motivo, revierten el stock si las asignaciones de lote lo permiten y conservan el movimiento marcado como anulado con responsable y fecha; un movimiento anulado ya no se puede editar ni anular otra vez. El backend valida y actualiza stock, lotes y movimientos en una sola transacción; rechaza las operaciones que exceden el stock disponible. `stockActual` del producto es de solo lectura y se mantiene sincronizado con los lotes.

La migración de lotes crea un lote de apertura con el stock y las fechas que ya tenía cada producto, preservando el inventario existente. `fechaVencimiento` en los movimientos se conserva para el historial anterior; los nuevos vencimientos se registran en el lote asociado a una entrada.

El historial permite consultar y exportar movimientos de un día, un mes o un rango personalizado. La exportación genera un archivo Excel `.xlsx` con los registros del período y filtros seleccionados.

## Acceso y protección de datos

El inventario y los movimientos requieren una sesión autenticada en el backend; no basta con ocultar páginas en el navegador. Solo una cuenta administradora de Django (superusuario) puede iniciar sesión. No hay registro público ni credenciales predeterminadas. Django guarda la contraseña usando su hash seguro; el frontend no la persiste y la sesión viaja en una cookie `HttpOnly`, `Secure` en producción y protegida contra CSRF. Los intentos de inicio de sesión tienen un límite básico de cinco por minuto.

El responsable de cada movimiento se toma del usuario autenticado en el servidor, no de un nombre enviado desde el formulario. Para crear una cuenta administradora, configura `DATABASE_URL` en un entorno confiable y ejecuta `python manage.py createsuperuser` desde `backend/`. Render Free no ofrece Shell; localmente puedes usar `backend/.env`, que no debe subirse al repositorio. Para cambiar la contraseña ejecuta `python manage.py changepassword <usuario>`. No agregues contraseñas a `render.yaml`, a variables `VITE_*` ni al repositorio.

La publicación actual usa Vercel para el frontend, Render para la API y Neon para PostgreSQL. Cloudflare Pages es una alternativa y no está configurado actualmente. En Vercel, conserva el proxy `/api/*` definido en `frontend/vercel.json` y elimina `VITE_API_URL` de las variables de producción: así el navegador usa el mismo origen del frontend y la sesión no depende de cookies de terceros. Si eliges Cloudflare Pages, define `API_ORIGIN=https://el-ballenato-api.onrender.com` como variable del entorno de Pages y deja `VITE_API_URL` sin configurar; la función de `frontend/functions/api/` reenvía esas peticiones al backend. Configura `FRONTEND_URL` en Render con el origen exacto publicado, sin `/` al final, para que Django valide CORS y CSRF.

## Despliegue

### Neon

1. Crea un proyecto PostgreSQL en Neon.
2. Copia la cadena pooled de PostgreSQL a `DATABASE_URL`, conservando `sslmode=require`.

### Render

1. Sube el proyecto a un repositorio Git y crea un Blueprint usando `render.yaml`.
2. El Blueprint instala `backend/requirements.txt`, recopila estáticos del admin, aplica migraciones y ejecuta `gunicorn config.wsgi:application`. La migración elimina la categoría de los productos y su tabla asociada, conservando el resto de los datos del inventario.
3. El Blueprint fija el servicio web en el plan Free. Este plan no tiene costo, pero se suspende tras inactividad y puede tardar en despertar. No cambies el plan ni agregues una base de datos de Render; la base de datos es Neon.
4. Configura `DATABASE_URL` con la URL Neon y `FRONTEND_URL` con el origen exacto del frontend publicado (actualmente, Vercel). Render genera `SECRET_KEY` desde el Blueprint. `ALLOWED_HOSTS` y `DEBUG` también están especificados en `render.yaml`.
5. El health check está en `/health`.

### Cloudflare Pages (alternativa, no configurada actualmente)

1. Usa `frontend` como directorio raíz, `npm run build` como comando y `dist` como directorio de salida.
2. Define `API_ORIGIN` como `https://el-ballenato-api.onrender.com` en las variables de Pages. No configures `VITE_API_URL` en producción.
3. Después de desplegar, comprueba que `FRONTEND_URL` en Render coincida con el dominio publicado.

### Vercel (frontend actual)

1. Importa o sube únicamente la carpeta `frontend`; la configuración de Vite compila `dist` y `vercel.json` habilita las rutas de React Router.
2. `frontend/vercel.json` reenvía `/api/*` a la API de Render para conservar las cookies de sesión en el mismo origen. No configures `VITE_API_URL` en el proyecto Vercel.
3. La instancia Render indicada arriba debe estar desplegada y accesible.

## Comprobaciones

Desde `backend/`, ejecuta:

```powershell
python manage.py check
python manage.py test
```

La API solo acepta operaciones de inventario con la sesión de la cuenta dueña; `usuario` en los movimientos se deriva de esa sesión.
