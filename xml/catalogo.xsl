<?xml version="1.0" encoding="UTF-8"?>
<!--
  catalogo.xsl — Transformación XSLT 1.0 de datos.xml a tarjetas HTML.
  NexusTech Hardware & Cloud

  Se ejecuta en el navegador mediante XSLTProcessor (js/catalog.js) y
  devuelve un fragmento HTML que se inserta en #catalog-output de catalog.html.

  Parámetro opcional:
    · categoria : si se indica, solo se muestran productos de esa categoría.
                  Vacío (por defecto) = todos los productos.

  Prueba en línea de comandos (libxslt):
    xsltproc xml/catalogo.xsl xml/datos.xml
-->
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">

  <xsl:output method="html" encoding="UTF-8" indent="yes"/>

  <xsl:param name="categoria" select="''"/>

  <!-- Raíz -->
  <xsl:template match="/">
    <xsl:apply-templates select="catalogo"/>
  </xsl:template>

  <!-- Contenedor del catálogo -->
  <xsl:template match="catalogo">
    <div class="catalog-result" data-render="xslt">
      <p class="catalog-meta">
        <xsl:text>Datos actualizados el </xsl:text>
        <time datetime="{@actualizado}">
          <xsl:value-of select="concat(substring(@actualizado, 9, 2), '/', substring(@actualizado, 6, 2), '/', substring(@actualizado, 1, 4))"/>
        </time>
        <xsl:text> · </xsl:text>
        <xsl:value-of select="count(producto)"/>
        <xsl:text> productos en datos.xml (versión </xsl:text>
        <xsl:value-of select="@version"/>
        <xsl:text>)</xsl:text>
      </p>
      <div class="catalog-grid">
        <xsl:choose>
          <xsl:when test="$categoria != ''">
            <xsl:apply-templates select="producto[categoria = $categoria]"/>
          </xsl:when>
          <xsl:otherwise>
            <xsl:apply-templates select="producto"/>
          </xsl:otherwise>
        </xsl:choose>
      </div>
    </div>
  </xsl:template>

  <!-- Tarjeta de producto -->
  <xsl:template match="producto">
    <article class="product-card"
             id="producto-{@id}"
             aria-labelledby="titulo-{@id}"
             data-id="{@id}"
             data-category="{categoria}"
             data-name="{nombre}"
             data-brand="{marca}"
             data-price="{precio}"
             data-rating="{valoracion}"
             data-stock="{stock/@disponibilidad}">

      <div class="product-card__media">
        <img src="{imagen/@src}" alt="{imagen/@alt}" width="400" height="300" loading="lazy" decoding="async"/>
        <xsl:if test="@destacado = 'si'">
          <span class="badge badge--featured">Destacado</span>
        </xsl:if>
      </div>

      <div class="product-card__body">
        <p class="product-card__meta">
          <span class="badge badge--category"><xsl:value-of select="categoria"/></span>
          <span class="product-card__brand"><xsl:value-of select="marca"/></span>
        </p>

        <h3 class="product-card__title" id="titulo-{@id}">
          <xsl:value-of select="nombre"/>
        </h3>

        <p class="product-card__sku">SKU: <xsl:value-of select="@id"/></p>

        <p class="product-card__rating">
          <span aria-hidden="true">★ </span>
          <xsl:value-of select="format-number(valoracion, '0.0')"/>
          <span class="visually-hidden"> de 5 puntos de valoración</span>
          <span aria-hidden="true"> / 5</span>
        </p>

        <p class="product-card__desc"><xsl:value-of select="descripcion"/></p>

        <dl class="spec-list">
          <xsl:for-each select="especificaciones/spec">
            <div class="spec-list__item">
              <dt><xsl:value-of select="@nombre"/></dt>
              <dd><xsl:value-of select="."/></dd>
            </div>
          </xsl:for-each>
        </dl>

        <footer class="product-card__footer">
          <p class="product-card__price">
            <span class="visually-hidden">Precio: </span>
            <xsl:value-of select="precio/@moneda"/>
            <xsl:text> </xsl:text>
            <xsl:value-of select="format-number(precio, '#,##0.00')"/>
            <xsl:choose>
              <xsl:when test="precio/@periodo = 'mensual'"><small> /mes</small></xsl:when>
              <xsl:when test="precio/@periodo = 'anual'"><small> /año</small></xsl:when>
            </xsl:choose>
          </p>
          <xsl:apply-templates select="stock"/>
        </footer>
      </div>
    </article>
  </xsl:template>

  <!-- Estado de disponibilidad -->
  <xsl:template match="stock">
    <p class="stock stock--{@disponibilidad}">
      <span class="stock__dot" aria-hidden="true"></span>
      <xsl:choose>
        <xsl:when test="@disponibilidad = 'en-stock'">
          <xsl:text>En stock (</xsl:text><xsl:value-of select="."/><xsl:text> uds.)</xsl:text>
        </xsl:when>
        <xsl:when test="@disponibilidad = 'bajo-stock'">
          <xsl:text>Últimas </xsl:text><xsl:value-of select="."/><xsl:text> uds.</xsl:text>
        </xsl:when>
        <xsl:when test="@disponibilidad = 'agotado'">
          <xsl:text>Agotado</xsl:text>
        </xsl:when>
        <xsl:otherwise>
          <xsl:text>Disponible bajo demanda</xsl:text>
        </xsl:otherwise>
      </xsl:choose>
    </p>
  </xsl:template>

</xsl:stylesheet>
