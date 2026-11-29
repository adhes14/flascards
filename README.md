# Flashcards PWA - Sistema de Estudio y Evaluación Adaptativo

Una aplicación web progresiva (**PWA**) moderna, interactiva y 100% offline para estudiar conceptos y evaluar retención mediante tarjetas de memoria (*flashcards*) con algoritmo de repetición ponderada según puntuación.

---

## 🧠 Lógica de Evaluación y Puntuación

La aplicación distingue entre dos modos de sesión:
- **Modo Estudio**: Repaso libre cara a cara (volteo de tarjetas y mezcla manual). **No** modifica la puntuación ni las estadísticas.
- **Modo Evaluación**: Sesión adaptativa e interactiva que selecciona tarjetas según su puntaje, genera el formato de pregunta adecuado, valida la respuesta y actualiza el progreso en **IndexedDB**.

### 1. Sistema de Puntuación y Estadísticas
Cada tarjeta mantiene una puntuación entera entre **`0` y `100`** (por defecto `0` al crearla o importarla sin puntaje):

| Resultado en Evaluación | Cambio de Puntuación | Límites |
| :--- | :--- | :--- |
| **Respuesta correcta** | **`+5` puntos** | Máximo `100` |
| **Respuesta incorrecta** | **`-3` puntos** | Mínimo `0` |

Además, tras cada respuesta evaluada se actualizan los contadores internos de la tarjeta (`timesReviewed`, `timesCorrect` y `lastReviewedAt`), y se recalcula el estado reactivo de la sesión en tiempo real.

#### Indicadores visuales y métricas de dominio:
- **Insignias de tarjeta y promedio del mazo** (el puntaje de un mazo es el promedio redondeado de sus tarjetas):
  - 🟢 **Alto (`>= 70`)**: Concepto bien retenido.
  - 🟡 **Medio (`35` – `69`)**: En proceso de consolidación.
  - 🔴 **Bajo (`< 35`)**: Requiere práctica adicional.
- **Alerta de refuerzo en mazos**: Cada mazo contabiliza y destaca las tarjetas con puntaje **menor a `30`** como tarjetas que necesitan refuerzo.

---

### 2. Selección Adaptativa de Tarjetas (Prioridad Ponderada)
Durante una sesión de evaluación, la siguiente tarjeta no se elige de forma uniforme, sino mediante un **sorteo aleatorio ponderado** basado en el puntaje actual de cada tarjeta:

$$\text{peso} = (100 - \text{score}_{\text{acotado}}) + 5$$

- Una tarjeta con **`0` puntos** tiene peso **`105`**.
- Una tarjeta con **`50` puntos** tiene peso **`55`**.
- Una tarjeta con **`100` puntos** tiene peso **`5`** (nunca llega a cero, por lo que sigue apareciendo ocasionalmente como repaso, con una proporción de probabilidad de **21:1** frente a una tarjeta en `0`).
- **Sin repetición consecutiva**: Si el mazo o sesión tiene **2 o más tarjetas**, se excluye del sorteo la tarjeta inmediatamente anterior para evitar que aparezca dos veces seguidas.

---

### 3. Selección del Tipo de Pregunta
Cada tarjeta posee la propiedad `customTestType` (`auto` por defecto).

- **Modo manual** (`multiple_choice`, `text` o `cloze`): Respeta el tipo configurado en la tarjeta. Si se fuerza `multiple_choice` pero no hay al menos **3 respuestas distintas** en el conjunto de tarjetas activas para usar como distractores, cambia automáticamente a `text`.
- **Modo automático (`auto`)**: Analiza la longitud del reverso de la tarjeta (`back`) siguiendo este orden de prioridad:
  1. **Completar espacios (`cloze`)**: Si la respuesta tiene **`>= 9` palabras** *o* **`>= 55` caracteres**.
  2. **Opción múltiple (`multiple_choice`)**: Si la respuesta tiene **`<= 4` palabras** *y* **`<= 35` caracteres**, y además existen al menos **3 respuestas distintas** en las demás tarjetas de la sesión (comparadas tras normalización) para generar distractores.
  3. **Escribir respuesta (`text`)**: Para respuestas de longitud intermedia, o respuestas cortas sin suficientes distractores disponibles.

---

### 4. Generación y Validación de Respuestas

1. **Opción Múltiple (`multiple_choice`)**:
   - Toma al azar **3 distractores** únicos de las otras tarjetas de la sesión, los mezcla con la respuesta correcta y presenta 4 opciones (`A`–`D`).
   - Se valida comparando exactamente la opción elegida con la respuesta de la tarjeta.

2. **Escribir Respuesta (`text`)**:
   - El usuario escribe la respuesta completa y se compara contra el reverso esperado tras aplicar la **normalización de texto**.

3. **Completar lo Restante (`cloze`)**:
   - Divide el texto en palabras y signos de puntuación, y busca palabras clave candidatas (solo letras, longitud **`>= 4`** tras normalizar y que no pertenezcan a la lista interna de *stop words* en español como `de`, `la`, `el`, `que`, `para`, etc.).
   - Si no encuentra candidatas, toma palabras alfabéticas de longitud **`>= 3`** (y como último recurso, oculta el último fragmento del texto).
   - Oculta al azar entre **1 y 2 palabras** (`min(2, max(1, floor(candidatas / 3)))`) sustituyéndolas por marcadores `[_____ #1_____]`, `[_____ #2_____]`.
   - Para considerar la tarjeta correcta, **todos** los espacios en blanco deben coincidir con su palabra esperada tras la normalización.

#### Normalización de texto (`text` y `cloze`):
Antes de comparar la respuesta del usuario con la esperada, ambos textos se normalizan:
1. Se convierten a **minúsculas**.
2. Se eliminan **acentos y signos diacríticos** mediante descomposición Unicode NFD (ej. `Árbol` → `arbol`, `Canción` → `cancion`).
3. Se colapsan **espacios y saltos de línea múltiples** en un solo espacio.
4. Se eliminan signos de **puntuación y espacios al inicio y al final** (`¿?¡!"'«»“”()[]{}.:;,`).

---

## 📥 Formatos de Importación de Mazos y Tarjetas

La aplicación permite importar tarjetas masivamente utilizando dos formatos: **CSV / TSV** (hojas de cálculo) y **JSON** (respaldos estructurados completos).

### 1. Formato CSV / TSV (Recomendado para Excel / Google Sheets)

Puedes preparar tus listas de estudio en Excel, Google Sheets o cualquier editor de texto y guardarlas como archivo `.csv` o `.tsv`.

#### Reglas del formato:
- **Columnas**:
  - **Columna 1**: Frente (Pregunta o Concepto) — *Obligatorio*.
  - **Columna 2**: Reverso (Respuesta o Explicación) — *Obligatorio*.
  - **Columna 3**: Puntuación inicial (número entero entre `0` y `100`) — *Opcional, por defecto 0*.
- **Fila de cabecera**: Opcional. La aplicación detecta automáticamente si la primera fila contiene encabezados como `Frente,Reverso`, `Pregunta,Respuesta`, `Concepto,Descripcion`, o `Front,Back`.
- **Delimitadores admitidos**:
  - Coma (`,`)
  - Punto y coma (`;`)
  - Tabulación (`\t` en archivos `.tsv`)
- **Texto con comas o saltos de línea**: Enciérralo entre comillas dobles (`"..."`).

#### Ejemplo 1: CSV Simple (`.csv`)
```csv
Frente,Reverso
¿Qué es HTML?,Lenguaje estándar para estructurar páginas web
¿Qué es CSS?,Lenguaje de hojas de estilo para diseñar documentos HTML
¿Qué es JavaScript?,Lenguaje de programación para dinamismo en la web
```

#### Ejemplo 2: CSV con punto y coma y puntuación inicial (`.csv`)
```csv
Pregunta;Respuesta;Puntuacion
CPU;Unidad Central de Procesamiento;20
RAM;Memoria de Acceso Aleatorio;0
SSD;Unidad de Estado Sólido;50
```

#### Ejemplo 3: Respuestas largas o con comas
```csv
Concepto,Descripcion
"Progressive Web App (PWA)","Una aplicación construida con tecnologías web que ofrece experiencias similares a aplicaciones nativas, funcionando sin conexión."
"Closure en JS","Una función que conserva acceso a su ámbito léxico externo incluso tras finalizar la función contenedora."
```

---

### 2. Formato JSON (Respaldo Completo)

El formato JSON es ideal para exportar o importar múltiples mazos simultáneamente, preservando metadatos como descripciones, tipos de evaluación específicos y puntuaciones actuales.

#### Estructura completa (Múltiples mazos):
```json
{
  "version": 1,
  "exportedAt": "2026-10-16T12:00:00.000Z",
  "decks": [
    {
      "name": "Vocabulario de Inglés",
      "description": "Términos esenciales de tecnología",
      "cards": [
        {
          "front": "Framework",
          "back": "Estructura conceptual y tecnológica de soporte predefinida sobre la cual se organiza y desarrolla un software.",
          "score": 15,
          "customTestType": "auto"
        },
        {
          "front": "Database",
          "back": "Base de datos",
          "score": 50,
          "customTestType": "multiple_choice"
        }
      ]
    },
    {
      "name": "Historia de la Computación",
      "description": "Hitos históricos de la informática",
      "cards": [
        {
          "front": "¿Quién es considerada la primera programadora de la historia?",
          "back": "Ada Lovelace",
          "score": 0,
          "customTestType": "auto"
        }
      ]
    }
  ]
}
```

#### Estructura simple (Listado directo de tarjetas en JSON):
También puedes importar un arreglo plano de objetos:
```json
[
  {
    "front": "¿Qué significa API?",
    "back": "Application Programming Interface",
    "score": 0
  },
  {
    "front": "¿Qué significa URL?",
    "back": "Uniform Resource Locator",
    "score": 0
  }
]
```

---

## 🖥️ Paso a Paso: Cómo Importar en la Aplicación

1. En la barra superior, haz clic en el botón **`Importar / Exportar`**.
2. En la pestaña **Importar**, haz clic sobre el recuadro o arrastra tu archivo `.csv`, `.tsv` o `.json`.
3. La aplicación analizará el archivo y te mostrará:
   - La cantidad de tarjetas detectadas.
   - Una **vista previa** de las primeras tarjetas para que verifiques que las columnas se interpretaron correctamente.
4. Si el archivo es CSV:
   - Puedes elegir **"A un mazo existente"** (seleccionando cuál en la lista desplegable).
   - O seleccionar **"Crear un nuevo mazo"** e indicar el nombre deseado.
5. Haz clic en **`Confirmar e Importar`**. Las tarjetas se guardarán de inmediato en tu almacenamiento local **IndexedDB** y estarán listas para estudiar o evaluar.

---

## 📤 Paso a Paso: Cómo Exportar tus Mazos

1. Haz clic en **`Importar / Exportar`** y selecciona la pestaña **Exportar** (o desde la pantalla de detalle de un mazo, haz clic en el botón directo **CSV**).
2. Elige si deseas exportar **"Colección completa"** o un mazo específico.
3. Elige el formato:
   - **Descargar CSV**: Para abrir en Excel, Numbers o Google Sheets.
   - **Descargar JSON**: Para respaldar tus datos con todas las puntuaciones y configuraciones.

---

## 🚀 Ejecución del Proyecto

### Requisitos previos:
- Node.js (v18 o superior)
- npm

### Comandos:
```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo local
npm run dev

# Ejecutar las pruebas unitarias automatizadas (Vitest)
npm run test

# Compilar para producción (PWA optimizada)
npm run build

# Previsualizar la compilación de producción localmente
npm run preview
```
