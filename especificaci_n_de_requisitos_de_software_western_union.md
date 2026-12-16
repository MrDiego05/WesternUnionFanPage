# Especificación de Requisitos de Software (SRS)
## Proyecto: Plataforma Digital de Remesas y Transferencias Internacionales (Modelo Western Union)

**Versión:** 1.0  
**Fecha:** 26 de noviembre de 2026  
**Estándar de Referencia:** IEEE 830 / ISO/IEC/IEEE 29148  
**Ecosistema Tecnológico:** Diseño UI/UX (Stitch) $\rightarrow$ Construcción Full-Stack (Antigravity) $\rightarrow$ Despliegue CI/CD (Netlify)

---

## 1. Introducción

### 1.1 Propósito
El propósito de este documento es definir de manera formal, completa y verificable los requisitos funcionales, no funcionales, de interfaz y de negocio para el desarrollo de una plataforma web progresiva (PWA) y portal transaccional inspirado en los servicios core de **Western Union**. Este documento servirá como contrato técnico entre los interesados (stakeholders), diseñadores UI/UX, arquitectos de software e ingenieros de calidad (QA).

### 1.2 Alcance del Sistema
El sistema, denominado **WU-Digital Core**, permitirá a usuarios remitentes y beneficiarios realizar cotizaciones en tiempo real, envíos de dinero nacionales e internacionales (remesas), seguimiento de transacciones mediante el código único **MTCN** (*Money Transfer Control Number*), localización de agencias físicas autorizadas y gestión de cumplimiento normativo (KYC/AML).  

Quedan fuera del alcance de esta versión inicial (MVP) la emisión de tarjetas prepagadas físicas propias y la integración directa con cámaras de compensación interbancaria propietarias (se utilizarán pasarelas simuladas/sandbox).

### 1.3 Definiciones, Acrónimos y Abreviaturas
*   **AML (*Anti-Money Laundering*):** Prevención de Lavado de Activos.
*   **FX (*Foreign Exchange*):** Tipo de cambio de divisas extranjeras.
*   **KYC (*Know Your Customer*):** Proceso de verificación de identidad del cliente.
*   **MTCN (*Money Transfer Control Number*):** Código numérico único de 10 dígitos asignado a cada transferencia para su rastreo y cobro.
*   **PCI-DSS:** Estándar de Seguridad de Datos para la Industria de Tarjetas de Pago.
*   **SRS:** Especificación de Requisitos de Software (*Software Requirements Specification*).

### 1.4 Referencias
*   Estándar ISO/IEC/IEEE 29148:2018 - *Systems and software engineering — Life cycle processes — Requirements engineering*.
*   Normativa PCI-DSS v4.0 para procesamiento de pagos con tarjetas.
*   Directrices GAFI/FATF sobre prevención de lavado de activos en transferencias electrónicas.

### 1.5 Visión General del Documento
El documento se organiza en cuatro secciones principales: la Sección 1 establece el marco introductorio; la Sección 2 describe la perspectiva general del producto, roles de usuario y restricciones; la Sección 3 detalla los requisitos específicos (funcionales, no funcionales y de datos); y la Sección 4 presenta la matriz de trazabilidad.

---

## 2. Descripción General

### 2.1 Perspectiva del Producto
**WU-Digital Core** es una aplicación web moderna construida bajo una arquitectura desacoplada (*JAMstack / Serverless*). 
*   **Capa de Diseño:** Prototipado de alta fidelidad y sistema de diseño atómico exportado desde **Stitch**.
*   **Capa de Aplicación:** Lógica de frontend, gestión de estado, validaciones y funciones *serverless* desarrolladas en **Antigravity**.
*   **Capa de Infraestructura:** Alojamiento global, CDN, certificados SSL automáticos y despliegue continuo gestionado en **Netlify**.

### 2.2 Funciones del Producto (Resumen)
1.  **Motor de Cotización FX:** Cálculo instantáneo de tasas de cambio, comisiones por método de pago/recepción y monto neto a recibir.
2.  **Gestión de Identidad y KYC:** Registro de usuarios, autenticación multifactor (MFA) y validación documental.
3.  **Orquestación de Transferencias:** Creación de órdenes de envío con generación automática de MTCN de 10 dígitos.
4.  **Rastreo de Transacciones:** Consulta pública y privada del estado del envío (*Iniciado, En Revisión KYC, Disponible para Cobro, Cobrado, Cancelado*).
5.  **Localizador de Agencias:** Mapa interactivo con filtros por horario, disponibilidad de efectivo y servicios activos.
6.  **Panel de Cumplimiento y Administración:** Revisión manual de alertas AML y auditoría de transacciones.

### 2.3 Características de los Usuarios (Roles)
| Rol | Descripción | Nivel de Privilegio |
| :--- | :--- | :--- |
| **Usuario Visitante** | Persona no autenticada que consulta tasas de cambio, busca agencias o rastrea un MTCN. | Público (Solo lectura) |
| **Cliente Remitente** | Usuario registrado y verificado (KYC aprobado) que envía dinero y gestiona beneficiarios. | Transaccional Estándar |
| **Cliente Beneficiario** | Persona que recibe fondos en cuenta bancaria, billetera móvil o ventanilla física. | Consulta / Recepción |
| **Agente de Ventanilla** | Operador en punto físico autorizado que valida identidad y liquida pagos en efectivo. | Operativo |
| **Oficial de Cumplimiento** | Analista que audita transacciones retenidas por reglas de negocio AML/KYC. | Administrativo / Auditoría |

### 2.4 Restricciones Generales
*   **Regulatorias:** Toda transacción superior a $\$1,000.00\text{ USD}$ (o su equivalente) requiere validación KYC nivel 2 obligatoria.
*   **Tecnológicas:** El frontend debe desplegarse como aplicación estática/híbrida en Netlify, delegando la lógica sensible a *Netlify Functions* (Node.js/TypeScript).
*   **Seguridad:** Ningún dato de tarjeta de crédito/débito debe almacenarse en los servidores de la aplicación (tokenización obligatoria).

### 2.5 Suposiciones y Dependencias
*   Se asume disponibilidad de una API externa de tasas de cambio (FX) con actualización cada 60 segundos.
*   Se depende de servicios de geolocalización (ej. Mapbox o Google Maps API) para el módulo de agencias.
*   El usuario cuenta con conexión a internet estable y un navegador web moderno actualizado.

---

## 3. Requisitos Específicos

### 3.1 Requisitos Funcionales (RF)

#### Módulo 1: Cotización y Conversión de Divisas
*   **RF-01 (Calculadora de Remesas):** El sistema debe permitir al usuario seleccionar país de origen, país de destino, monto a enviar (o monto exacto a recibir), método de pago (Tarjeta, Transferencia Bancaria) y método de entrega (Efectivo en agencia, Depósito bancario, Billetera móvil).
*   **RF-02 (Cálculo de Tarifa y Tipo de Cambio):** El sistema debe calcular y mostrar desglosadamente: monto enviado, comisión del servicio, tasa de cambio aplicada ($1\text{ Origen} = X\text{ Destino}$) y total neto a recibir antes de iniciar el pago.
*   **RF-03 (Bloqueo Temporal de Tasa):** Una vez iniciada la orden de envío, el sistema debe congelar la tasa de cambio cotizada durante un lapso de $15\text{ minutos}$ para completar el pago.

#### Módulo 2: Gestión de Usuarios y Verificación KYC
*   **RF-04 (Registro y Autenticación):** El sistema debe permitir el registro mediante correo electrónico y número telefónico, exigiendo verificación OTP (código de un solo uso) y autenticación multifactor (MFA) para inicios de sesión desde dispositivos nuevos.
*   **RF-05 (Onboarding KYC):** El sistema debe solicitar al remitente la captura de documento de identidad oficial (anverso y reverso) y una prueba de vida (*selfie*) antes de aprobar su primera transacción internacional.
*   **RF-06 (Directorio de Beneficiarios):** El remitente debe poder guardar, editar y eliminar beneficiarios frecuentes (nombre legal completo, país, datos bancarios o teléfono).

#### Módulo 3: Procesamiento de Transferencias y MTCN
*   **RF-07 (Generación de Orden y MTCN):** Al confirmar el pago exitoso de una transferencia, el sistema debe generar un código único **MTCN** de $10\text{ dígitos}$ numéricos y emitir un comprobante descargable en formato PDF.
*   **RF-08 (Motor de Reglas AML):** Antes de liberar los fondos para cobro, el sistema debe evaluar automáticamente el monto acumulado mensual del remitente y listas restrictivas. Si se supera el umbral configurado, la transacción pasará a estado `EN_REVISION_CUMPLIMIENTO`.
*   **RF-09 (Modificación y Cancelación):** El remitente podrá solicitar la cancelación y reembolso de una transferencia siempre que su estado sea `DISPONIBLE_PARA_COBRO` y no haya sido liquidada en ventanilla o abonada en cuenta.

#### Módulo 4: Seguimiento y Red de Agencias
*   **RF-10 (Rastreo por MTCN):** Cualquier usuario podrá ingresar un código MTCN de 10 dígitos para visualizar el estado actual de la transferencia en tiempo real, ocultando datos personales sensibles (enmascaramiento de nombres y montos).
*   **RF-11 (Buscador de Agencias):** El sistema debe mostrar en un mapa las agencias cercanas según la ubicación del usuario o búsqueda por ciudad/código postal, indicando dirección, horarios de atención y estado operativo (`Abierto` / `Cerrado`).

#### Módulo 5: Operación de Ventanilla y Cumplimiento
*   **RF-12 (Liquidación en Ventanilla):** El rol *Agente de Ventanilla* debe poder buscar una orden por MTCN, registrar los datos del documento de identidad presentado por el beneficiario y marcar la orden como `COBRADA`.
*   **RF-13 (Gestión de Alertas AML):** El *Oficial de Cumplimiento* debe visualizar una bandeja de transacciones retenidas, revisar la documentación KYC adjunta y dictaminar su aprobación (`LIBERAR`) o rechazo (`RECHAZAR_Y_REEMBOLSAR`).

---

### 3.2 Requisitos No Funcionales (RNF)

#### Seguridad y Cumplimiento
*   **RNF-01 (Cifrado en Tránsito y Reposo):** Toda comunicación cliente-servidor debe utilizar TLS 1.3. Los datos personales identificables (PII) almacenados en base de datos deben cifrarse mediante AES-256.
*   **RNF-02 (Cumplimiento PCI-DSS):** La captura de datos de tarjetas debe realizarse exclusivamente mediante elementos embebidos (*iframes* tokenizados) de una pasarela certificada PCI-DSS Nivel 1.
*   **RNF-03 (Auditoría Inmutable):** Toda creación, cambio de estado o consulta de una transacción debe registrarse en una bitácora de auditoría con marca de tiempo UTC, dirección IP y ID de usuario.

#### Rendimiento y Disponibilidad
*   **RNF-04 (Tiempo de Respuesta):** El motor de cotización (RF-01/RF-02) debe responder en menos de $500\text{ ms}$ en el percentil 95 ($p95$). La carga inicial de la aplicación en Netlify CDN debe ser inferior a $1.5\text{ segundos}$ (*First Contentful Paint*).
*   **RNF-05 (Disponibilidad):** El sistema debe garantizar un acuerdo de nivel de servicio (SLA) de disponibilidad del $99.9\%$ mensual.

#### Usabilidad y Diseño (Stitch / Antigravity)
*   **RNF-06 (Diseño Responsivo y Accesibilidad):** La interfaz construida desde Stitch y compilada en Antigravity debe adaptarse fluidamente a dispositivos móviles ($360\text{px}$), tabletas y escritorio ($1920\text{px}$), cumpliendo con las pautas de accesibilidad **WCAG 2.1 Nivel AA** (contraste adecuado y navegación por teclado).
*   **RNF-07 (Internacionalización - i18n):** La interfaz debe soportar cambio dinámico de idioma (Español e Inglés como base) y formateo local de monedas y fechas.

---

### 3.3 Requisitos de Interfaz Externa
*   **RIE-01 (Pasarela de Pagos):** Integración vía API RESTful (ej. Stripe / Adyen) para procesamiento de cobros con tarjetas débito/crédito y validación 3D Secure.
*   **RIE-02 (Proveedor FX):** Consumo de servicio web JSON para obtención de tasas de cambio mayoristas y cálculo de *spread*.
*   **RIE-03 (Notificaciones):** Integración con proveedor de mensajería (ej. Twilio / SendGrid) para envío automático de SMS y correos electrónicos con el código MTCN al remitente y beneficiario.

---

### 3.4 Modelo Lógico de Datos (Entidades Principales)

```text
+-------------------+       +------------------------+       +-------------------+
|      USUARIO      |       |     TRANSACCION        |       |   BENEFICIARIO    |
+-------------------+       +------------------------+       +-------------------+
| PK id_usuario     |1     *| PK id_transaccion      |*     1| PK id_beneficiario|
|    nombre_legal   |-------|    mtcn (10 digitos)   |-------|    nombre_legal   |
|    email          |       | FK id_remitente        |       |    pais_destino   |
|    telefono       |       | FK id_beneficiario     |       |    metodo_entrega |
|    estado_kyc     |       |    monto_origen        |       |    datos_cuenta   |
|    nivel_riesgo   |       |    moneda_origen       |       +-------------------+
+-------------------+       |    tasa_fx_aplicada    |
                            |    comision            |       +-------------------+
                            |    monto_destino       |       |      AGENCIA      |
                            |    moneda_destino      |       +-------------------+
                            |    estado_orden        |*     1| PK id_agencia     |
                            | FK id_agencia_pago     |-------|    codigo_agente  |
                            |    fecha_creacion      |       |    latitud_longitud|
                            +------------------------+       |    horario_atencion|
                                                             +-------------------+
```

---

## 4. Matriz de Trazabilidad

| ID Requisito | Módulo / Categoría | Prioridad | Caso de Prueba Asociado | Componente Arquitectura |
| :--- | :--- | :--- | :--- | :--- |
| **RF-01, RF-02** | Cotización FX | Alta (MVP) | `TC-001`: Cálculo exacto de comisiones y FX | Frontend Stitch + API FX |
| **RF-03** | Cotización FX | Media | `TC-002`: Expiración de tasa a los 15 minutos | Serverless Function (Antigravity) |
| **RF-04, RF-05** | Usuarios y KYC | Alta (MVP) | `TC-003`: Flujo completo de registro y verificación | Auth Service + Proveedor KYC |
| **RF-07** | Transferencias | Alta (MVP) | `TC-004`: Unicidad de MTCN y generación de PDF | Core Transaccional + DB |
| **RF-08, RF-13** | Cumplimiento AML | Alta (MVP) | `TC-005`: Bloqueo por umbral y liberación manual | Motor Reglas + Panel Admin |
| **RF-10** | Seguimiento | Alta (MVP) | `TC-006`: Consulta pública con enmascaramiento | Vista Pública + API Consulta |
| **RF-11** | Red de Agencias | Media | `TC-007`: Filtrado geográfico de puntos activos | Mapa Interactivo + API Maps |
| **RNF-01, RNF-02** | Seguridad | Crítica | `TC-008`: Auditoría TLS 1.3 y tokenización PCI | Netlify Edge + Pasarela Pago |