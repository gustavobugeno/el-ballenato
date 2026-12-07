# El Ballenato

El Ballenato prioriza la calidad de los productos del mar y el servicio gourmet. Esta aplicación centraliza el inventario que antes se gestionaba manualmente: materias primas marinas, movimientos, vencimientos y alertas.

## Stack

- Frontend: React, Vite, React Router DOM, Axios, Tailwind CSS, SweetAlert2 y Recharts.
- Backend: Python, Django, Django REST Framework y Django ORM.
- Base de datos: PostgreSQL en Neon.
- Despliegue: frontend en Cloudflare Pages y API en Render.
- Categorías del inventario: pescados, crustáceos, moluscos, cefalópodos, conservas y otros productos del mar.

## Estructura principal

```text
El Ballenato/
├── backend/
│   ├── config/                  # Configuración, URLconf, WSGI y ASGI de Django
│   ├── inventory/
│   │   ├── migrations/
│   │   ├── management/commands/ # Semilla inicial de categorías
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
   python manage.py seed_categories
   python manage.py runserver 8000
   ```

   La API queda en `http://localhost:8000/api`; el health check es `http://localhost:8000/health`.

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
| GET | `/api/products` | Lista; acepta `search`, `categoryId`, `status=low\|expired\|expiring` |
| GET | `/api/products/:id` | Detalle |
| POST | `/api/products` | Crear producto sin stock inicial |
| PUT | `/api/products/:id` | Actualizar |
| DELETE | `/api/products/:id` | Eliminar si no tiene lotes ni movimientos |
| GET | `/api/categories` | Categorías |
| GET | `/api/movements` | Historial; acepta `productId`, `type`, `limit` |
| POST | `/api/movements` | Registrar entrada, salida o ajuste auditado |
| GET | `/api/dashboard/stats` | Totales, alertas, gráficos y últimos movimientos |

Los productos tienen categoría y descripción, pero el stock y las fechas de ingreso/caducidad corresponden a sus lotes. Registrar una entrada crea un lote; las salidas y los ajustes de reducción descuentan primero los lotes con vencimiento más próximo (FEFO). Los ajustes aceptan cantidades firmadas: positivas para aumentar y negativas para reducir. Cada movimiento conserva el responsable y la observación para auditoría. El backend valida y actualiza stock, lotes y movimientos en una sola transacción; rechaza las operaciones que exceden el stock disponible. `stockActual` del producto es de solo lectura y se mantiene sincronizado con los lotes.

La migración de lotes crea un lote de apertura con el stock y las fechas que ya tenía cada producto, preservando el inventario existente. `fechaVencimiento` en los movimientos se conserva para el historial anterior; los nuevos vencimientos se registran en el lote asociado a una entrada.

## Despliegue

### Neon

1. Crea un proyecto PostgreSQL en Neon.
2. Copia la cadena pooled de PostgreSQL a `DATABASE_URL`, conservando `sslmode=require`.

### Render

1. Sube el proyecto a un repositorio Git y crea un Blueprint usando `render.yaml`.
2. El Blueprint instala `backend/requirements.txt`, recopila estáticos del admin, aplica migraciones, actualiza las categorías al catálogo de productos del mar y ejecuta `gunicorn config.wsgi:application`. Los productos de categorías anteriores se reclasifican por nombre; si no se reconoce su tipo, quedan en "Otros productos del mar".
3. El Blueprint fija el servicio web en el plan Free. Este plan no tiene costo, pero se suspende tras inactividad y puede tardar en despertar. No cambies el plan ni agregues una base de datos de Render; la base de datos es Neon.
4. Configura `DATABASE_URL` con la URL Neon y `FRONTEND_URL` con el origen exacto de Cloudflare Pages (por ejemplo, `https://el-ballenato.pages.dev`). Render genera `SECRET_KEY` desde el Blueprint. `ALLOWED_HOSTS` y `DEBUG` también están especificados en `render.yaml`.
5. El health check está en `/health`.

### Cloudflare Pages

1. Usa `frontend` como directorio raíz, `npm run build` como comando y `dist` como directorio de salida.
2. Define `VITE_API_URL` con la URL de Render más `/api`, por ejemplo `https://el-ballenato-api.onrender.com/api`.
3. Después de desplegar, comprueba que `FRONTEND_URL` en Render coincida con el dominio publicado.

### Vercel (vista previa del frontend)

1. Importa o sube únicamente la carpeta `frontend`; la configuración de Vite compila `dist` y `vercel.json` habilita las rutas de React Router.
2. Para que las páginas consulten datos reales, define `VITE_API_URL` con una API Django pública. Sin esa variable, la vista previa no tendrá conexión al inventario.
3. La instancia Render indicada arriba debe estar desplegada y accesible antes de configurar la URL; no uses una URL local como `localhost`.

## Comprobaciones

Desde `backend/`, ejecuta:

```powershell
python manage.py check
python manage.py test
```

No hay autenticación configurada: `usuario` es un campo de auditoría ingresado en el formulario, no una identidad verificada.
