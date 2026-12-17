# Arquitectura Técnica — Dinosaur Collection

Este documento recoge la arquitectura validada, las decisiones técnicas aprobadas, el esquema de almacenamiento SQLite/Web, las incompatibilidades detectadas antes de programar y el plan de desarrollo por fases.

---

## 1. Decisiones aprobadas

1. **Stack tecnológico:** React + TypeScript + Vite + Tailwind CSS + Motion + Capacitor (APK/AAB para Google Play). El módulo `src/core/` es 100 % independiente de React, del navegador y de la temática.
2. **Almacenamiento dual:**
   - **Android (producción):** SQLite nativo mediante `@capacitor-community/sqlite` tras `StoragePort`.
   - **Navegador (desarrollo/pruebas):** Adaptador `WebIndexedDBStorage` (IndexedDB) tras el mismo `StoragePort`, evitando dependencias de WebAssembly/`jeep-sqlite` en la vista previa web.
3. **Créditos y publicidad:**
   - Libro mayor inmutable (`credit_transactions`) + operaciones atómicas (`BEGIN TRANSACTION ... COMMIT / ROLLBACK`).
   - 1 anuncio recompensado = `+1` crédito; 1 desbloqueo = `-10` créditos; los créditos no caducan.
   - Desarrollo inicial con `MockAdProvider`. En producción con AdMob, los créditos solo se otorgan tras recibir el evento nativo `Rewarded` del SDK; nunca por anuncios cancelados, cerrados antes de tiempo o fallidos.
4. **Distribución de la colección inicial (100 cartas):**
   - Comunes: **35** (probabilidad de aparición: 45 %)
   - Poco comunes: **25** (probabilidad: 25 %)
   - Raras: **18** (probabilidad: 15 %)
   - Épicas: **12** (probabilidad: 9 %)
   - Legendarias: **7** (probabilidad: 5 %)
   - Míticas: **3** (probabilidad: 1 %)
5. **Cartas repetidas (v1):** Únicamente se contabilizan en el inventario y estadísticas del álbum (`count - 1`). No se canjean ni eliminan.
6. **Preguntas educativas (v1):** 1 pregunta offline por dinosaurio con 4 opciones, 1 respuesta correcta y explicación científica. Sin recompensas económicas en v1.
7. **Reutilización:** Cero referencias a dinosaurios dentro de `src/core/` o `src/platform/`. Toda la lógica temática reside en `src/themes/<temática>/`.

---

## 2. Estructura de carpetas

```text
src/
├── core/                         # MOTOR REUTILIZABLE (100 % TS puro)
│   ├── types/                    # Contratos: i18n, rarity, card, credits, collection, quiz, theme
│   ├── ports/                    # StoragePort, AdProviderPort
│   ├── engine/                   # (Fase 1) CollectionEngine, ProbabilityEngine, CreditLedger, QuizEngine
│   └── index.ts
│
├── platform/                     # ADAPTADORES DE ENTORNO (Fase 2)
│   ├── storage/
│   │   ├── CapacitorSQLiteStorage.ts
│   │   ├── WebIndexedDBStorage.ts
│   │   └── createStorageAdapter.ts
│   ├── ads/
│   │   ├── AdMobRewardedProvider.ts
│   │   └── MockAdProvider.ts
│   └── i18n/
│
├── themes/                       # PAQUETES TEMÁTICOS INTERCAMBIABLES
│   └── dinosaurs/
│       ├── types.ts              # DinosaurMetadata
│       ├── theme.config.ts       # (Fase 3) Paleta, reglas de créditos y 6 rarezas
│       ├── cards/                # (Fase 3) Catálogo de 100 dinosaurios + quiz
│       └── assets/               # Ilustraciones WebP optimizadas
│
├── state/                        # (Fase 4) Store React conectado al motor
├── ui/                           # (Fase 4-5) Interfaz estilo TCG + animaciones Motion
└── App.tsx
```

---

## 3. Esquema SQLite (Capacitor Android)

```sql
CREATE TABLE IF NOT EXISTS wallet_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  balance INTEGER NOT NULL CHECK (balance >= 0),
  schema_version INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS credit_transactions (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  reference_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS user_inventory (
  card_id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL,
  first_unlocked_at INTEGER NOT NULL,
  count INTEGER NOT NULL CHECK (count >= 1)
);

CREATE TABLE IF NOT EXISTS claimed_milestones (
  milestone_id TEXT PRIMARY KEY,
  collection_id TEXT NOT NULL,
  claimed_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_progress (
  card_id TEXT PRIMARY KEY,
  answered_correctly INTEGER NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempted_at INTEGER NOT NULL
);
```

---

## 4. Incompatibilidades técnicas detectadas y mitigaciones

1. **`@capacitor-community/sqlite` en entorno Vite Web (`jeep-sqlite` / `sql.js`):**
   - *Problema:* En navegador requiere copiar `sql-wasm.wasm` a `public/assets/` y cabeceras COOP/COEP que pueden entrar en conflicto con entornos embebidos/iframe.
   - *Mitigación:* Uso de `WebIndexedDBStorage` en plataforma `web` y `CapacitorSQLiteStorage` únicamente cuando `Capacitor.isNativePlatform()` es verdadero, con importación dinámica para no romper el bundle web.
2. **TypeScript 7 (`7.0.2`), Vite 8 (`8.3.0`) y React 19 (`19.0.1`) frente a plugins Capacitor:**
   - *Problema:* Algunos plugins comunitarios declaran peerDependencies para Vite/TS anteriores o tipos menos estrictos.
   - *Mitigación:* Aislamiento estricto tras `src/platform/` y `skipLibCheck: true` en `tsconfig.json`.
3. **Eventos de recompensa en `@capacitor-community/admob`:**
   - *Problema:* El evento `Dismissed` se dispara incluso si el usuario cierra o cancela el anuncio antes de completarlo.
   - *Mitigación:* Solo se resuelve `{ status: 'REWARDED' }` si se recibió el evento `Rewarded` antes del cierre; en caso contrario se devuelve `CANCELLED` o `FAILED` sin acreditar saldo.
4. **Reglas de versión Android para AdMob y Google Play:**
   - Requiere `minSdkVersion >= 24`, `APPLICATION_ID` en `AndroidManifest.xml`, no duplicar `play-services-ads` en Gradle y configurar UMP (consentimiento GDPR) en la fase de integración nativa.
5. **Volumen de 100 ilustraciones en APK/AAB:**
   - Estandarizar assets en WebP comprimido y carga diferida (`loading="lazy"`) en el álbum para mantener el paquete ligero y el desplazamiento fluido.

---

## 5. Plan de desarrollo por fases

- **Fase 0 (Completada):** Validación arquitectónica, contratos TypeScript en `src/core/`, esquema SQLite, identidad base e identificación de incompatibilidades.
- **Fase 1 — Motor de coleccionismo (`src/core/engine/`):** `ProbabilityEngine`, `CreditLedger`, `CollectionEngine`, `QuizEngine` y pruebas unitarias/verificación de invariantes (atomicidad, idempotencia y distribución).
- **Fase 2 — Capa de plataforma (`src/platform/`):** Adaptadores `WebIndexedDBStorage`, `CapacitorSQLiteStorage`, `MockAdProvider`, `AdMobRewardedProvider` (preparado) y sistema `i18n` (`es` base, estructura lista para `en`/`fr`).
- **Fase 3 — Catálogo científico y tema Dinosaurios (`src/themes/dinosaurs/`):** Definición de los 100 dinosaurios (35/25/18/12/7/3) con rigor científico, notas de incertidumbre cuando apliquen, 100 preguntas de 4 opciones y assets visuales.
- **Fase 4 — Interfaz visual TCG, Álbum y Flujo de Desbloqueo (`src/state/` + `src/ui/`):** Pantalla de descubrimiento, animaciones diferenciadas con `motion` (especialmente Legendaria y Mítica), álbum filtrable/buscable, ficha científica y modo preguntas offline.
- **Fase 5 — Empaquetado Capacitor Android & AdMob real:** Configuración de `capacitor.config.ts`, `android/`, prueba en dispositivo real, integración de AdMob Rewarded Ads + UMP y preparación de APK/AAB para Google Play.
