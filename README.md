# Flashcards PWA - Sistema de Estudio y Evaluación Adaptativo

Una aplicación web progresiva (**PWA**) moderna, interactiva y 100% offline para estudiar conceptos y evaluar retención mediante tarjetas de memoria (*flashcards*) con algoritmo de repetición ponderada según puntuación.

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
