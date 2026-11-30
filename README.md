# NexusTech Hardware & Cloud

Sitio web estático de demostración de una empresa tecnológica ficticia, construido con **HTML5, CSS3, XML, DTD, XSD, XSLT y JavaScript** sin dependencias externas. Listo para publicarse en **GitHub Pages**.

## Estructura

```
.
├── index.html          Página principal (propuesta de valor, soluciones, destacados, novedades)
├── about.html          Misión, visión, trayectoria, equipo y tabla comparativa accesible
├── catalog.html        Catálogo dinámico generado desde XML + XSLT
├── contact.html        Formulario de contacto con validación HTML5 + JavaScript
├── css/
│   └── styles.css      Hoja de estilos (variables, Grid/Flexbox, 3 breakpoints, animaciones)
├── js/
│   ├── main.js         Menú adaptable, cabecera, animaciones de aparición
│   ├── catalog.js      Carga datos.xml + catalogo.xsl y aplica XSLTProcessor (con respaldo DOM)
│   └── contact.js      Validación accesible y envío simulado del formulario
├── xml/
│   ├── datos.xml       8 productos tecnológicos
│   ├── catalogo.dtd    DTD: estructura y atributos
│   ├── catalogo.xsd    XSD: estructura + tipos de datos, rangos y patrones
│   └── catalogo.xsl    XSLT 1.0: transforma el XML en tarjetas HTML
├── img/
│   ├── logo.svg, favicon.svg, hero.svg
│   └── products/       8 ilustraciones SVG de producto
└── .nojekyll           Indica a GitHub Pages que sirva los archivos tal cual
```

## Probar en local

El catálogo lee archivos XML con `fetch()`, algo que los navegadores **bloquean** al abrir la página con doble clic (`file://`). Usa un servidor local:

```bash
# Desde la carpeta del proyecto
python -m http.server 8000
# Abre http://localhost:8000
```

También sirve la extensión **Live Server** de VS Code.

## Validar los archivos XML

Con `xmllint` (libxml2):

```bash
xmllint --noout --dtdvalid xml/catalogo.dtd xml/datos.xml
xmllint --noout --schema xml/catalogo.xsd xml/datos.xml
xsltproc xml/catalogo.xsl xml/datos.xml
```

O con Python + lxml (`pip install lxml`):

```bash
cd xml
python -c "from lxml import etree as E; d=E.parse('datos.xml'); print('DTD:', E.DTD('catalogo.dtd').validate(d)); print('XSD:', E.XMLSchema(E.parse('catalogo.xsd')).validate(d))"
```

Ambas validaciones deben devolver `True`.

## Compatibilidad del catálogo (XSLT)

`js/catalog.js` funciona en tres niveles:

1. **XSLTProcessor disponible** → transforma `datos.xml` con `catalogo.xsl` en el navegador. Aviso verde: *«Catálogo generado con XSLT»*.
2. **XSLTProcessor no disponible o con error** (algunos navegadores están retirando XSLT) → genera el mismo marcado recorriendo el XML con la API DOM. Aviso amarillo: *«modo de compatibilidad»*. El catálogo se ve igual.
3. **No se pueden descargar los archivos** (p. ej. `file://`) → aviso rojo con instrucciones para usar un servidor.

## Publicar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo `nexustech-web`), público y **sin** README inicial.
2. En la carpeta del proyecto:
   ```bash
   git init
   git add .
   git commit -m "Sitio NexusTech Hardware & Cloud"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/nexustech-web.git
   git push -u origin main
   ```
   (Alternativa sin terminal: en el repositorio, **Add file → Upload files**, arrastra **todo el contenido** de la carpeta —no la carpeta en sí— y confirma.)
3. En GitHub: **Settings → Pages → Build and deployment**.
   - *Source*: **Deploy from a branch**
   - *Branch*: **main** y carpeta **/ (root)** → **Save**.
4. Espera 1–2 minutos (pestaña **Actions** muestra el despliegue). La URL será
   `https://TU-USUARIO.github.io/nexustech-web/`.

## Lista de verificación tras publicar

- [ ] La portada carga con estilos, logo y la ilustración del hero.
- [ ] Los 4 enlaces del menú funcionan y el activo aparece resaltado.
- [ ] En el móvil (o con la ventana estrecha) aparece el botón **Menú** y despliega la navegación.
- [ ] `catalog.html` muestra 8 tarjetas y el aviso verde (XSLT) o amarillo (compatibilidad).
- [ ] La búsqueda, el filtro de categoría y la ordenación responden.
- [ ] `contact.html`: enviar vacío muestra el resumen de errores; con datos válidos aparece el mensaje de éxito con número de referencia.
- [ ] La consola del navegador (F12) no muestra errores 404.

> Las rutas del sitio son **relativas**, por lo que funciona igual en la raíz de un dominio o en la subruta `/nombre-repo/` de GitHub Pages. Respeta mayúsculas y minúsculas en los nombres de archivo: GitHub Pages distingue entre ellas.
