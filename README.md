# WU-Digital Core — Western Union

Aplicación web **Angular 22** (PWA instalable y lista para móvil) inspirada en Western Union, construida a partir del SRS `especificaci_n_de_requisitos_de_software_western_union.md` y de los mockups de `WesternUnionAssets/`.

Incluye los portales de **cliente**, **cajero (agente)** y **cumplimiento**, con backend de demostración 100 % local (`localStorage`) para poder probar todos los flujos sin servidor.

---

## Credenciales de demostración

Contraseña para todas las cuentas: `demo1234`. El login siempre pide un código MFA (el botón **«Usar este código»** rellena el OTP de demo).

| Rol | Correo | Ruta inicial |
|---|---|---|
| Cliente | `carlos.mendoza@email.com` | `/app/inicio` |
| Cajero / Agente | `carlos.r@westernunion.com` | `/cajero` |
| Oficial de Cumplimiento | `oficial.aml@westernunion.com` | `/cumplimiento` |

> El registro de nuevos clientes también está disponible en `/registro` (con OTP simulado y verificación KYC).

---

## Funcionalidades (trazadas al SRS)

| Ref. | Implementación |
|---|---|
| RF-01 / RF-02 | Cotizador de divisas en tiempo real y cálculo inverso (monto a recibir → monto a enviar) en `/app/transferir`. |
| RF-03 | Bloqueo de tipo de cambio de 15 minutos con temporizador visible; si expira, se solicita renovación. |
| RF-04 | Registro e inicio de sesión con OTP y MFA en dispositivo nuevo; sesión persistida y logout. |
| RF-05 | Onboarding KYC en el perfil del cliente: documento frontal, reverso y selfie con cámara/archivo, estados y nivel KYC. |
| RF-06 | CRUD de beneficiarios (crear, editar, eliminar, seleccionar) por país y método de entrega. |
| RF-07 | Creación de transferencias con **MTCN único de 10 dígitos** y comprobante PDF descargable (jsPDF). |
| RF-08 | Reglas AML: más de USD 1.000 con KYC < Nivel 2 → revisión KYC; acumulado mensual > USD 3.000 o lista restringida → revisión de cumplimiento. |
| RF-09 | Cancelación y reembolso solo permitidos en estado `DISPONIBLE_PARA_COBRO`. |
| RF-10 | Rastreo público en `/rastreo` por MTCN con nombres y montos enmascarados. |
| RF-11 | Localizador de agencias en `/agencias` con mapa Leaflet/OpenStreetMap, marcadores, filtros y geolocalización. |
| RF-12 | Liquidación en ventanilla (`/cajero/cobro`): búsqueda por MTCN, verificación KYC, marcado `COBRADO`, registro de discrepancia y comprobante. |
| RF-13 | Cola de cumplimiento (`/cumplimiento`): expedientes con documentos, notas y acciones `LIBERAR` / `RECHAZAR_Y_REEMBOLSAR` con confirmación. |
| Extra | Portal de caja: envío en ventanilla (`/cajero/envio`), arqueo y cierre/reapertura de turno (`/cajero/arqueo`), perfil del cajero. |

**No funcionales**

- **PCI (simulado)**: nunca se guarda el PAN ni el CVV; solo se persiste el método tokenizado (marca + últimos 4 dígitos). El formulario de tarjeta nueva se limpia tras confirmar.
- **Auditoría**: bitácora inmutable en UTC con usuario, IP y acción (login, transferencia, retención AML, cobro, cierre de turno, decisiones de cumplimiento, etc.).
- **Responsive**: diseño fluido de 360 px a 1920 px, navegación inferior en móvil y shells por rol.
- **Accesibilidad**: foco visible, contraste WCAG AA, etiquetas ARIA, modales con `role="dialog"`, navegación por teclado.
- **i18n**: diccionario ES/EN completo (859 claves por idioma) con cambio de idioma en caliente, moneda, fechas y números localizados.
- **PWA**: `@angular/service-worker`, manifiesto, iconos 72–512 px (incluye maskable), caché de app y de tiles del mapa, funcionamiento offline de la shell.

---

## Despliegue en Netlify

El proyecto incluye `netlify.toml` con la configuración necesaria:

- **Node 24** (`NODE_VERSION = "24"` y `.nvmrc`): Angular CLI 22 exige `^22.22.3 || ^24.15.0 || >=26.0.0`; el Node por defecto de Netlify puede no cumplir el requisito y hacer fallar el build.
- **Build**: `npm run build`.
- **Publicación**: `dist/wu-digital/browser` (build de producción con PWA).
- **Redirects SPA**: `/* → /index.html` (200) para que funcionen `/login`, `/registro`, `/app/...` al recargar o entrar directo.

Para desplegar manualmente: `npm run build` y subir `dist/wu-digital/browser`, o conectar el repositorio a Netlify (la configuración se toma de `netlify.toml`).

## Conexión con Supabase

La autenticación está conectada a **Supabase Auth** mediante `@supabase/supabase-js`:

- Configuración pública en `src/environments/environment.ts`:
  - `supabaseUrl`: `https://sirzecayeljicfeyctip.supabase.co`
  - `supabaseKey`: publishable key del proyecto (clave pública de cliente; nunca se usa `service_role`).
- **Creación de cuentas**: al verificar el OTP en `/registro`, se llama a `supabase.auth.signUp({ email, password, options.data })` con nombre, teléfono, país e idioma como metadatos. Si Supabase confirma la creación, el usuario se refleja en la base local (con `supabaseId`, `authProvider: 'supabase'` y `emailConfirmed`) y continúa al paso KYC.
- **Inicio de sesión**: las cuentas locales (semilla o ya reflejadas) validan en local con MFA; si la cuenta no existe en el dispositivo, se autentica contra Supabase con `signInWithPassword` y se crea el espejo local antes del paso MFA.
- **Errores gestionados**: correo duplicado, correo inválido, contraseña débil, correo sin confirmar y límite de envío de correos de Supabase, con mensajes ES/EN.
- **Datos operativos** (beneficiarios, transacciones, auditoría): siguen viviendo en `localStorage` en modo demo. El esquema SQL de Postgres ya está preparado en `supabase/schema.sql` para una siguiente fase de migración de datos.

### Crear las tablas en Supabase

La publishable key (`sb_publishable_...`) es una clave de cliente: **no puede ejecutar DDL** (`CREATE TABLE`), por diseño de seguridad. Para crear las tablas hay que aplicar el esquema desde el panel de Supabase:

1. Abre el proyecto en [Supabase Dashboard](https://supabase.com/dashboard) → **SQL Editor** → **New query**.
2. Copia y pega todo el contenido de [`supabase/schema.sql`](supabase/schema.sql).
3. Pulsa **Run**. El script es idempotente y crea:
   - Tablas: `profiles`, `beneficiaries`, `transactions`, `notifications`, `cash_sessions`, `audit_log`.
   - Triggers: `on_auth_user_created` (crea el perfil automáticamente al registrarse en Auth) y `updated_at`.
   - Políticas RLS por rol/propietario y la función RPC `track_transfer(p_mtcn)` para rastreo público enmascarado.
4. Verifica en **Table Editor** que aparecen las tablas. Las cuentas de Auth ya existentes se rellenan en `profiles` mediante el backfill del script.

> **Nota importante de configuración**: para desarrollo se recomienda mantener **Confirm email** desactivado en *Supabase Dashboard → Authentication → Sign In / Providers → Email* (`mailer_autoconfirm: true`). así `signUp` devuelve sesión inmediata, no consume el límite de ~2 correos/hora del SMTP integrado y las cuentas nuevas pueden iniciar sesión al instante desde otro dispositivo. Si se activa la confirmación, el usuario debe confirmar el enlace enviado a su correo antes de poder iniciar sesión desde un dispositivo nuevo.

---

## Stack y arquitectura

- **Angular 22.3** standalone, **signals**, **zoneless**, rutas lazy y `roleGuard`/`authGuard`/`guestGuard`.
- **CSS propio** con design system y variables (sin Tailwind ni Angular Material), tipografía `Plus Jakarta Sans` (Fontsource) e iconos `Material Symbols Rounded`.
- **Librerías**: `@supabase/supabase-js` (Supabase Auth), `jspdf` (carga dinámica para PDF de comprobantes y actas de arqueo), `leaflet` + `@types/leaflet`, `@angular/service-worker`.
- **Persistencia demo**: `DatabaseService` sobre `localStorage` (clave `wu_digital_db`) con datos semilla realistas; los servicios (`AuthService`, `FxService`, `TransferService`, `AgencyService`, `PdfService`, `ToastService`) encapsulan toda la lógica y aplican validaciones de rol como defensa en profundidad.

```
src/app/
├── app.ts / app.routes.ts / app.config.ts
├── core/
│   ├── models.ts, currency.ts, seed.ts, format.service.ts
│   ├── guards/auth.guards.ts
│   ├── i18n/ (i18n.service.ts, translations.ts, t.pipe.ts)
│   └── services/ (database, auth, fx, transfer, agency, pdf, toast)
├── shared/ (shells, topbar, bottom-nav, status-badge, tracking-panel, kyc-form, toast-host…)
└── features/
    ├── landing/, auth/ (login, register), public/ (rastreo, agencias, 404)
    ├── client/ (inicio, transferir, retiros, movimientos, perfil)
    ├── cashier/ (inicio, cobro, envío, arqueo, perfil)
    └── compliance/
```

---

## Rutas principales

| Ruta | Descripción |
|---|---|
| `/` | Landing pública |
| `/login`, `/registro` | Autenticación con MFA / alta de cliente |
| `/rastreo` | Rastreo público por MTCN |
| `/agencias` | Localizador de agencias con mapa |
| `/app/inicio`, `/app/transferir`, `/app/retiros`, `/app/movimientos`, `/app/perfil` | Portal del cliente |
| `/cajero`, `/cajero/cobro`, `/cajero/envio`, `/cajero/arqueo`, `/cajero/perfil` | Portal del cajero |
| `/cumplimiento` | Panel de cumplimiento AML/KYC |
| `**` | Página 404 |

---

## Scripts

```bash
npm start              # Servidor de desarrollo en http://localhost:4200
npm run build          # Build de producción en dist/wu-digital/browser (incluye PWA)
npm run watch          # Build en modo desarrollo con watch
CI=1 npm test -- --watch=false   # Pruebas unitarias (Vitest)
```

### Pruebas

- **Unitarias**: `src/app/core/services/transfer.service.spec.ts` (10 pruebas sobre reglas RF-01…RF-13: cotización, MTCN único, AML, cancelación/reembolso, roles, cumplimiento, caja) + `src/app/app.spec.ts` → 12 pruebas en total.
- **Verificación manual/e2e**: se validaron con Playwright los flujos completos de cliente (crear transferencia, pago con tarjeta tokenizada, PDF, retención AML), cajero (cobro, cierre y reapertura de turno), cumplimiento (liberar y rechazar/reembolsar), rastreo público, agencias y PWA offline.

---

## PWA e instalación

El build de producción genera en `dist/wu-digital/browser`:

- `manifest.webmanifest` (nombre, colores, iconos, `display: standalone`)
- `ngsw-worker.js` y `ngsw.json` (configuración en `ngsw-config.json`)
- `icons/` e `images/`

Para probarla en local sirve el build con fallback SPA a `index.html` (por ejemplo `npx serve -s dist/wu-digital/browser -l 4300` o cualquier servidor con rewrites). Desde Chrome/Edge/Brave o Android se puede **Instalar aplicación**; en iOS, *Compartir → Añadir a pantalla de inicio*. La shell carga sin conexión tras la primera visita.

---

## Lista para app móvil (Capacitor)

La app ya cumple los requisitos para empaquetarse como app nativa sin cambios de código:

- Diseño responsive con soporte de áreas seguras (`safe-area-inset-*`), navegación táctil inferior y objetivos táctiles ≥ 44 px.
- PWA con service worker y manifiesto configurados.
- Sin dependencias de servidor: el backend demo funciona embebido.

Pasos sugeridos cuando se quiera generar el binario Android/iOS:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "WU Digital" com.westernunion.wudigital --web-dir=dist/wu-digital/browser
npm run build
npx cap add android && npx cap sync android
npx cap open android
```

---

## Alcance y notas

Proyecto **de demostración académica**: los datos, credenciales, OTP y pagos son simulados y viven en `localStorage` del navegador. Para producción habría que sustituir los servicios por una API real con autenticación robusta, cifrado y cumplimiento normativo. Para reiniciar los datos demo basta con borrar la clave `wu_digital_db` del almacenamiento local (o usar la opción de restablecer datos del perfil).
