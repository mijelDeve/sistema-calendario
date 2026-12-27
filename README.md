# Calendario

Todo lo que tiene fecha en mis sistemas, en un solo lugar. La especificación está en `CALENDARIO.md`; las decisiones, en `docs/decisiones.md`.

**Estado:** etapa 5. Con `Ctrl K` se busca, se va a una fecha o se crea escribiendo, y con `?` se ven los atajos. Se crean eventos propios, también con repetición, y se planifican las tareas de Mis Tareas: día, hora, duración y completar. Los cambios se guardan allá. Los hitos y entregas de Proyectos son **solo para consultar**.

**Crear un evento:** clic en un espacio libre, arrastrar para definir la duración, la tecla `C` o el botón «Crear».

## Desarrollo

```bash
cp .env.example .env
pnpm install
pnpm db:up          # PostgreSQL 17 en 127.0.0.1:5512
pnpm db:migrate
pnpm dev            # http://127.0.0.1:3900
```

Revisión completa: `pnpm check` (tipos, lint, formato, pruebas y compilación), `pnpm test:integration` y `pnpm test:e2e`.

Sin sistemas conectados, el calendario muestra solo los eventos propios. Con `APP_DATOS_DE_EJEMPLO=si` muestra datos inventados.

## Conectar Mis Tareas y Proyectos

Cada sistema tiene su propia clave. La de Proyectos solo lee; la de Mis Tareas lee y planifica. Orden: Mis Tareas, Proyectos y Calendario.

1. Genera dos claves, una por sistema: `openssl rand -hex 32`.
2. En el `.env` de **Mis Tareas**, agrega `calendario:<clave 1>` a `API_KEYS`, separada por una coma de las que ya haya.
3. En el `.env` de **Proyectos**, pon el hash de la clave 2, no la clave: `CALENDARIO_CLAVE_HASH=<hash>`. Se obtiene con `printf %s '<clave 2>' | sha256sum`.
4. En el `.env` de **Calendario**, con los tres en el mismo servidor:

   ```bash
   COMPOSE_FILE=docker-compose.yml:docker-compose.sistemas.yml
   MIS_TAREAS_URL=http://mis-tareas:3000
   MIS_TAREAS_CLAVE=<clave 1>
   MIS_TAREAS_URL_PUBLICA=http://<IP de tu VPN>:3300
   PROYECTOS_URL=http://proyectos-app-1:3000
   PROYECTOS_CLAVE=<clave 2>
   PROYECTOS_URL_PUBLICA=http://<IP de tu VPN>:3400
   ```

   Proyectos debe estar en la red `mis-tareas-api`; ya lo está si se sincroniza con Mis Tareas.

En Ajustes se ve si cada conexión funciona y cuándo se actualizó.

## Servidor

```bash
cp .env.example .env   # define POSTGRES_PASSWORD, APP_BIND y APP_HOSTS
docker compose up -d --build
```

Las migraciones se aplican solas al arrancar.

## Respaldos

Los eventos propios no existen en ningún otro lugar. Detalles en `docs/respaldos.md`.

```bash
scripts/respaldo/respaldar.sh /ruta/de/respaldos
scripts/respaldo/restaurar.sh calendario-FECHA.dump
```

## Seguridad

**No tiene login:** la protección es la red. Publícala solo en la IP de tu VPN (`APP_BIND`), nunca en `0.0.0.0` ni en internet. Pon en `APP_HOSTS` la IP o el nombre con que la abres; cualquier otra dirección recibe un 403.
