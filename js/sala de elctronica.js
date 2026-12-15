// ================= LABORATORIO DE ELECTRONICA UTEG GUAYAQUIL (v2 ARQUITECTONICA) =================
// Dimensiones: 11m ancho (X) x 11m fondo (Z) x 3.8m alto (Y)
// Espacio central 100% abierto para retos y movimiento en VR

AFRAME.registerComponent('laboratorio-electronica-uteg', {
  init: function () {
    const W = 11.2;
    const D = 11.2;
    const H = 3.8;
    const grupo = new THREE.Group();

    this.leds = [];
    this.ultimoTickLed = 0;
    this.faseOnda = 0;
    this.ultimoTickOnda = 0;

    const srgb = (tex) => {
      if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // ---------------- MATERIALES ARQUITECTONICOS SOBRIOS ----------------
    const matBlancoArq = new THREE.MeshStandardMaterial({ color: '#e6ecf2', roughness: 0.55, metalness: 0.08 });
    const matPanelClaro = new THREE.MeshStandardMaterial({ color: '#cfd9e3', roughness: 0.45, metalness: 0.15 });
    const matAntracita = new THREE.MeshStandardMaterial({ color: '#1a2433', roughness: 0.45, metalness: 0.45 });
    const matAzulOscuro = new THREE.MeshStandardMaterial({ color: '#0c1d36', roughness: 0.4, metalness: 0.35 });
    const matAluminio = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.32, metalness: 0.78 });
    const matMetalOscuro = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.38, metalness: 0.65 });
    const matRojoUteg = new THREE.MeshStandardMaterial({
      color: '#c8102e',
      emissive: '#7f0a1d',
      emissiveIntensity: 0.35,
      roughness: 0.35
    });
    const matLedCyan = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    const matLedBlanco = new THREE.MeshBasicMaterial({ color: '#f0f9ff' });
    const matVidrio = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.9
    });

    // ---------------- 1. PISO PULIDO CON JUNTAS Y SOMBRA PERIMETRAL (AO PINTADO) ----------------
    const canvasPiso = document.createElement('canvas');
    canvasPiso.width = 1024;
    canvasPiso.height = 1024;
    const ctxP = canvasPiso.getContext('2d');

    // Gradiente radial suave (mas luminoso al centro, sombra natural en bordes)
    const gradP = ctxP.createRadialGradient(512, 512, 80, 512, 512, 720);
    gradP.addColorStop(0, '#c8d4e0');
    gradP.addColorStop(0.65, '#9fb0c2');
    gradP.addColorStop(1, '#64768a');
    ctxP.fillStyle = gradP;
    ctxP.fillRect(0, 0, 1024, 1024);

    // Baldosas grandes de laboratorio (8x8)
    ctxP.strokeStyle = 'rgba(30, 41, 59, 0.24)';
    ctxP.lineWidth = 3;
    for (let i = 0; i <= 1024; i += 128) {
      ctxP.beginPath(); ctxP.moveTo(i, 0); ctxP.lineTo(i, 1024); ctxP.stroke();
      ctxP.beginPath(); ctxP.moveTo(0, i); ctxP.lineTo(1024, i); ctxP.stroke();
    }

    // Reflejo sutil de las tiras LED del techo sobre el piso pulido
    const reflejo = ctxP.createLinearGradient(0, 0, 0, 1024);
    reflejo.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    reflejo.addColorStop(0.5, 'rgba(240, 249, 255, 0.12)');
    reflejo.addColorStop(1, 'rgba(56, 189, 248, 0.08)');
    ctxP.fillStyle = reflejo;
    ctxP.fillRect(260, 80, 90, 864);
    ctxP.fillRect(674, 80, 90, 864);

    // Marco tecnologico sutil en el suelo (zona libre central)
    ctxP.strokeStyle = 'rgba(14, 165, 233, 0.55)';
    ctxP.lineWidth = 4;
    ctxP.strokeRect(140, 140, 744, 744);
    ctxP.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctxP.lineWidth = 2;
    ctxP.strokeRect(156, 156, 712, 712);

    const piso = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({
        map: srgb(new THREE.CanvasTexture(canvasPiso)),
        roughness: 0.26,
        metalness: 0.22
      })
    );
    piso.rotation.x = -Math.PI / 2;
    grupo.add(piso);

    // ---------------- 2. TECHO CON PLENO OSCURO + PLAFONES FLOTANTES + LUZ LINEAL ----------------
    const techoPleno = new THREE.Mesh(new THREE.PlaneGeometry(W, D), matAntracita);
    techoPleno.rotation.x = Math.PI / 2;
    techoPleno.position.y = H;
    grupo.add(techoPleno);

    // 3 Grandes plafones acusticos claros suspendidos (crean profundidad real en el techo)
    [-3.1, 0, 3.1].forEach((tz) => {
      const plafon = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.12, 2.2), matBlancoArq);
      plafon.position.set(0, H - 0.14, tz);
      grupo.add(plafon);

      // Marco luminoso perimetral en cada plafon
      const luzLarga1 = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.025, 0.08), matLedBlanco);
      luzLarga1.position.set(0, H - 0.205, tz - 0.92);
      grupo.add(luzLarga1);

      const luzLarga2 = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.025, 0.08), matLedBlanco);
      luzLarga2.position.set(0, H - 0.205, tz + 0.92);
      grupo.add(luzLarga2);
    });

    // ---------------- 3. PORTICOS ARQUITECTONICOS CON LED CIAN (ENVUELVEN PAREDES Y TECHO) ----------------
    [-3.6, 0, 3.6].forEach((pz) => {
      // Costilla izquierda (pared de equipamiento)
      const colIzq = new THREE.Mesh(new THREE.BoxGeometry(0.26, H, 0.34), matBlancoArq);
      colIzq.position.set(-W / 2 + 0.13, H / 2, pz);
      grupo.add(colIzq);

      const ledIzq = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.2, 0.045), matLedCyan);
      ledIzq.position.set(-W / 2 + 0.265, H / 2, pz);
      grupo.add(ledIzq);

      // Costilla derecha (junto al ventanal)
      const colDer = new THREE.Mesh(new THREE.BoxGeometry(0.26, H, 0.34), matBlancoArq);
      colDer.position.set(W / 2 - 0.13, H / 2, pz);
      grupo.add(colDer);

      const ledDer = new THREE.Mesh(new THREE.BoxGeometry(0.03, H - 0.2, 0.045), matLedCyan);
      ledDer.position.set(W / 2 - 0.265, H / 2, pz);
      grupo.add(ledDer);

      // Viga superior conectando ambos lados
      const viga = new THREE.Mesh(new THREE.BoxGeometry(W, 0.24, 0.34), matBlancoArq);
      viga.position.set(0, H - 0.12, pz);
      grupo.add(viga);

      const ledViga = new THREE.Mesh(new THREE.BoxGeometry(W - 0.52, 0.03, 0.045), matLedCyan);
      ledViga.position.set(0, H - 0.245, pz);
      grupo.add(ledViga);
    });

    // ---------------- 4. PARED FRONTAL (Z = -5.6): MONOLITO UTEG + PANTALLA + CIRCUITOS ----------------
    const paredFondo = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.2), matBlancoArq);
    paredFondo.position.set(0, H / 2, -D / 2 - 0.1);
    grupo.add(paredFondo);

    // Nicho arquitectonico central oscuro (sobresale en capas para dar volumen)
    const monolitoFondo = new THREE.Mesh(new THREE.BoxGeometry(6.8, H - 0.2, 0.14), matAzulOscuro);
    monolitoFondo.position.set(0, (H - 0.2) / 2, -D / 2 + 0.07);
    grupo.add(monolitoFondo);

    // Lineas LED cian enmarcando el monolito central
    [-3.42, 3.42].forEach((lx) => {
      const tira = new THREE.Mesh(new THREE.BoxGeometry(0.04, H - 0.25, 0.04), matLedCyan);
      tira.position.set(lx, (H - 0.2) / 2, -D / 2 + 0.14);
      grupo.add(tira);
    });
    const tiraSupFondo = new THREE.Mesh(new THREE.BoxGeometry(6.88, 0.04, 0.04), matLedCyan);
    tiraSupFondo.position.set(0, H - 0.22, -D / 2 + 0.14);
    grupo.add(tiraSupFondo);

    // Zocalo oscuro corrido
    const zocaloFondo = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.06), matAntracita);
    zocaloFondo.position.set(0, 0.08, -D / 2 + 0.03);
    grupo.add(zocaloFondo);

    // Cabecera institucional UTEG (elegante, tipografia fina, emblema circular)
    const canvasHeader = document.createElement('canvas');
    canvasHeader.width = 1400;
    canvasHeader.height = 220;
    const ctxH = canvasHeader.getContext('2d');
    const gradH = ctxH.createLinearGradient(0, 0, 1400, 0);
    gradH.addColorStop(0, '#09172b');
    gradH.addColorStop(0.5, '#0f2747');
    gradH.addColorStop(1, '#09172b');
    ctxH.fillStyle = gradH;
    ctxH.fillRect(0, 0, 1400, 220);

    // Emblema circular UTEG
    ctxH.beginPath();
    ctxH.arc(135, 110, 68, 0, Math.PI * 2);
    ctxH.fillStyle = '#0c1d36';
    ctxH.fill();
    ctxH.lineWidth = 6;
    ctxH.strokeStyle = '#38bdf8';
    ctxH.stroke();

    ctxH.beginPath();
    ctxH.arc(135, 110, 56, 0, Math.PI * 2);
    ctxH.lineWidth = 4;
    ctxH.strokeStyle = '#c8102e';
    ctxH.stroke();

    ctxH.fillStyle = '#ffffff';
    ctxH.font = 'bold 34px Arial';
    ctxH.textAlign = 'center';
    ctxH.fillText('UTEG', 135, 122);

    // Titulos limpios
    ctxH.textAlign = 'left';
    ctxH.fillStyle = '#ffffff';
    ctxH.font = 'bold 52px Arial';
    ctxH.fillText('LABORATORIO DE ELECTRÓNICA', 238, 98);
    ctxH.fillStyle = '#7dd3fc';
    ctxH.font = '500 28px Arial';
    ctxH.fillText('UNIVERSIDAD TECNOLÓGICA EMPRESARIAL DE GUAYAQUIL · ECUADOR', 238, 148);

    // Acento rojo institucional sutil debajo del texto
    ctxH.fillStyle = '#c8102e';
    ctxH.fillRect(238, 168, 220, 6);
    ctxH.fillStyle = '#38bdf8';
    ctxH.fillRect(466, 168, 660, 6);

    const cartelUteg = new THREE.Mesh(
      new THREE.PlaneGeometry(6.3, 0.92),
      new THREE.MeshBasicMaterial({ map: srgb(new THREE.CanvasTexture(canvasHeader)) })
    );
    cartelUteg.position.set(0, 3.08, -D / 2 + 0.148);
    grupo.add(cartelUteg);

    // Pantalla panoramica principal con osciloscopio + PCB en vivo (5.2m x 1.85m)
    const marcoPantalla = new THREE.Mesh(new THREE.BoxGeometry(5.36, 1.98, 0.06), matMetalOscuro);
    marcoPantalla.position.set(0, 1.54, -D / 2 + 0.15);
    grupo.add(marcoPantalla);

    this.canvasOnda = document.createElement('canvas');
    this.canvasOnda.width = 1024;
    this.canvasOnda.height = 384;
    this.ctxOnda = this.canvasOnda.getContext('2d');
    this.texOnda = srgb(new THREE.CanvasTexture(this.canvasOnda));
    this.dibujarOsciloscopio(0);

    const pantallaLed = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 1.84),
      new THREE.MeshBasicMaterial({ map: this.texOnda })
    );
    pantallaLed.position.set(0, 1.54, -D / 2 + 0.185);
    grupo.add(pantallaLed);

    // Paneles laterales decorativos con pistas de circuito PCB iluminadas (flanqueando el monolito)
    const texCircuito = this.crearTexturaCircuitoPCB();
    [-4.5, 4.5].forEach((px) => {
      const marcoPcb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.75, 0.06), matAntracita);
      marcoPcb.position.set(px, 1.82, -D / 2 + 0.04);
      grupo.add(marcoPcb);

      const panelPcb = new THREE.Mesh(
        new THREE.PlaneGeometry(1.62, 2.62),
        new THREE.MeshBasicMaterial({ map: texCircuito })
      );
      panelPcb.position.set(px, 1.82, -D / 2 + 0.075);
      grupo.add(panelPcb);
    });

    // ---------------- 5. PARED IZQUIERDA (X = -5.6): GABINETES EMPOTRADOS + CONSOLAS DE PRUEBA ----------------
    const paredIzq = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, D), matPanelClaro);
    paredIzq.position.set(-W / 2 - 0.1, H / 2, 0);
    grupo.add(paredIzq);

    // Nicho 1 (frontal-izquierdo): Estanteria acristalada moderna con instrumentacion real
    grupo.add(this.crearGabineteModerno(-W / 2 + 0.24, -1.8, Math.PI / 2, matAntracita, matAluminio, matVidrio, matLedCyan));
    // Nicho 2 (trasero-izquierdo): Segunda estanteria de instrumentacion
    grupo.add(this.crearGabineteModerno(-W / 2 + 0.24, 1.8, Math.PI / 2, matAntracita, matAluminio, matVidrio, matLedCyan));

    // Pantalla vertical de diagnostico en el tramo delantero izquierdo (Z = -4.55)
    grupo.add(this.crearPantallaLateral(-W / 2 + 0.06, 1.9, -4.55, Math.PI / 2, 'SISTEMAS EMBEBIDOS', [
      'ARM Cortex-M4 @ 168 MHz',
      'Bus I2C / SPI / UART: OK',
      'ADC 12-bit: 3.30 V REF',
      'Estado sensores: ACTIVO'
    ], matMetalOscuro));

    // Pantalla vertical en tramo trasero izquierdo (Z = 4.55)
    grupo.add(this.crearPantallaLateral(-W / 2 + 0.06, 1.9, 4.55, Math.PI / 2, 'SEGURIDAD ESD', [
      'Alimentación: 110V / 220V',
      'Puesta a tierra: < 2 Ω',
      'Protección diferencial: ON',
      'Norma IEEE / IEC-61340'
    ], matMetalOscuro));

    // ---------------- 6. PARED DERECHA (X = +5.6): GRAN VENTANAL AL CAMPUS GUAYAQUIL ----------------
    const mureteDer = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.85, D), matBlancoArq);
    mureteDer.position.set(W / 2 + 0.1, 0.425, 0);
    grupo.add(mureteDer);

    const dintelDer = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.55, D), matBlancoArq);
    dintelDer.position.set(W / 2 + 0.1, H - 0.275, 0);
    grupo.add(dintelDer);

    // Panorama exterior luminoso de Guayaquil (cielo calido, edificios modernos y palmeras)
    const vistaCampus = new THREE.Mesh(
      new THREE.PlaneGeometry(D, 2.5),
      new THREE.MeshBasicMaterial({ map: this.crearTexturaExteriorGuayaquil() })
    );
    vistaCampus.rotation.y = -Math.PI / 2;
    vistaCampus.position.set(W / 2 + 0.22, 2.05, 0);
    grupo.add(vistaCampus);

    // Cristal y perfiles elegantes en gris antracita
    const cristalVentana = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.2, 2.4), matVidrio);
    cristalVentana.rotation.y = -Math.PI / 2;
    cristalVentana.position.set(W / 2 + 0.02, 2.05, 0);
    grupo.add(cristalVentana);

    for (let vz = -5.4; vz <= 5.41; vz += 1.8) {
      const perfil = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 0.06), matAntracita);
      perfil.position.set(W / 2 - 0.01, 2.05, vz);
      grupo.add(perfil);
    }
    const repisaVentana = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, D), matAntracita);
    repisaVentana.position.set(W / 2 - 0.04, 0.87, 0);
    grupo.add(repisaVentana);

    // Canaleta tecnica cromada bajo el ventanal
    const canaletaDer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, D - 0.6), matAluminio);
    canaletaDer.position.set(W / 2 - 0.03, 0.58, 0);
    grupo.add(canaletaDer);

    // ---------------- 7. PARED TRASERA (Z = +5.6): ACCESO DE VIDRIO TEMPLADO ----------------
    const paredTrasIzq = new THREE.Mesh(new THREE.BoxGeometry(4.4, H, 0.2), matBlancoArq);
    paredTrasIzq.position.set(-3.4, H / 2, D / 2 + 0.1);
    grupo.add(paredTrasIzq);

    const paredTrasDer = new THREE.Mesh(new THREE.BoxGeometry(4.4, H, 0.2), matBlancoArq);
    paredTrasDer.position.set(3.4, H / 2, D / 2 + 0.1);
    grupo.add(paredTrasDer);

    const dintelPuerta = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 2.45, 0.2), matBlancoArq);
    dintelPuerta.position.set(0, 2.45 + (H - 2.45) / 2, D / 2 + 0.1);
    grupo.add(dintelPuerta);

    // Marco antracita + puerta doble de vidrio
    const marcoSupP = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 0.14), matAntracita);
    marcoSupP.position.set(0, 2.45, D / 2 - 0.01);
    grupo.add(marcoSupP);

    [-1.2, 0, 1.2].forEach((px) => {
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.45, 0.12), matAntracita);
      poste.position.set(px, 1.225, D / 2 - 0.01);
      grupo.add(poste);
    });

    [-0.6, 0.6].forEach((hx) => {
      const hoja = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.38, 0.025), matVidrio);
      hoja.position.set(hx, 1.21, D / 2 - 0.01);
      grupo.add(hoja);

      // Franja esmerilada central en el vidrio de la puerta
      const franja = new THREE.Mesh(
        new THREE.BoxGeometry(1.10, 0.18, 0.028),
        new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.35 })
      );
      franja.position.set(hx, 1.15, D / 2 - 0.01);
      grupo.add(franja);

      const manija = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.52, 8), matAluminio);
      manija.position.set(hx > 0 ? 0.12 : -0.12, 1.15, D / 2 - 0.07);
      grupo.add(manija);
    });

    // Placa UTEG + letrero de salida
    const placaSalida = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.20, 0.04), matMetalOscuro);
    placaSalida.position.set(0, 2.72, D / 2 - 0.02);
    grupo.add(placaSalida);

    const luzSalida = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.14),
      new THREE.MeshBasicMaterial({ color: '#10b981' })
    );
    luzSalida.rotation.y = Math.PI;
    luzSalida.position.set(0, 2.72, D / 2 - 0.045);
    grupo.add(luzSalida);

    // 2 Racks de servidores / telecomunicaciones sobrios en las esquinas traseras
    grupo.add(this.crearRackModerno(-4.35, D / 2 - 0.42, Math.PI, matMetalOscuro, matAntracita, matVidrio));
    grupo.add(this.crearRackModerno(4.35, D / 2 - 0.42, Math.PI, matMetalOscuro, matAntracita, matVidrio));

    // Acento rojo institucional discreto en la pared trasera
    const lineaRojaTras = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.04, 0.03), matRojoUteg);
    lineaRojaTras.position.set(0, 3.25, D / 2 - 0.015);
    grupo.add(lineaRojaTras);

    this.el.setObject3D('mesh', grupo);
    this.crearColisiones(W, D, H);
  },

  // ---------------- GABINETE DE INSTRUMENTACION SOBRIO (SIN CAJAS CHILLONAS) ----------------
  crearGabineteModerno: function (x, z, rotY, matCuerpo, matAluminio, matVidrio, matLed) {
    const gab = new THREE.Group();
    gab.position.set(x, 0, z);
    gab.rotation.y = rotY;

    const ancho = 2.85;
    const alto = 2.45;
    const prof = 0.44;

    // Fondo y marco
    const fondo = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, 0.04), matCuerpo);
    fondo.position.set(0, alto / 2, -prof / 2 + 0.02);
    gab.add(fondo);

    [0.05, alto - 0.04].forEach((py) => {
      const tapa = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.08, prof), matCuerpo);
      tapa.position.set(0, py, 0);
      gab.add(tapa);
    });

    [-ancho / 2 + 0.04, 0, ancho / 2 - 0.04].forEach((px) => {
      const div = new THREE.Mesh(new THREE.BoxGeometry(0.06, alto, prof), matCuerpo);
      div.position.set(px, alto / 2, 0);
      gab.add(div);
    });

    // Tira LED interior superior (ilumina los equipos como vitrina de museo/lab)
    const tiraInt = new THREE.Mesh(new THREE.BoxGeometry(ancho - 0.16, 0.02, 0.03), matLed);
    tiraInt.position.set(0, alto - 0.10, -0.05);
    gab.add(tiraInt);

    // 3 Repisas con equipos de electronica (osciloscopios, fuentes DC, analizadores, cajas ESD grises)
    const matEquipo = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.35, metalness: 0.65 });
    const matEquipoClaro = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.4, metalness: 0.3 });

    for (let r = 0; r < 3; r++) {
      const ry = 0.56 + r * 0.58;
      const repisa = new THREE.Mesh(new THREE.BoxGeometry(ancho - 0.10, 0.025, prof - 0.06), matAluminio);
      repisa.position.set(0, ry, 0);
      gab.add(repisa);

      // 4 Equipos bien proporcionados por repisa
      [-1.02, -0.36, 0.36, 1.02].forEach((ex, idx) => {
        const esClaro = (r + idx) % 2 === 0;
        const eq = new THREE.Mesh(
          new THREE.BoxGeometry(0.50, 0.24, 0.28),
          esClaro ? matEquipoClaro : matEquipo
        );
        eq.position.set(ex, ry + 0.135, -0.02);
        gab.add(eq);

        // Mini pantalla frontal del equipo
        const pantalla = new THREE.Mesh(
          new THREE.PlaneGeometry(0.22, 0.11),
          new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#0284c7' : '#0f766e' })
        );
        pantalla.position.set(ex - 0.08, ry + 0.14, 0.123);
        gab.add(pantalla);

        // LED de estado
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.009, 6, 6),
          new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? '#38bdf8' : '#4ade80' })
        );
        led.position.set(ex + 0.16, ry + 0.16, 0.125);
        gab.add(led);
        this.leds.push({ mesh: led, fase: Math.random() * 10 });
      });
    }

    // Puertas de vidrio templado con marco fino
    const vidrio = new THREE.Mesh(new THREE.BoxGeometry(ancho - 0.10, alto - 0.14, 0.015), matVidrio);
    vidrio.position.set(0, alto / 2, prof / 2 - 0.01);
    gab.add(vidrio);

    return gab;
  },

  // ---------------- RACK DE RED / INSTRUMENTACION ----------------
  crearRackModerno: function (x, z, rotY, matOscuro, matChasis, matVidrio) {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;

    const w = 0.78;
    const h = 2.15;
    const d = 0.62;

    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matChasis);
    cuerpo.position.y = h / 2;
    rack.add(cuerpo);

    for (let i = 0; i < 6; i++) {
      const yU = 0.30 + i * 0.29;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(w - 0.10, 0.22, 0.03), matOscuro);
      blade.position.set(0, yU, d / 2 + 0.005);
      rack.add(blade);

      for (let l = 0; l < 3; l++) {
        const c = l === 0 ? '#4ade80' : '#38bdf8';
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.01, 6, 6),
          new THREE.MeshBasicMaterial({ color: c })
        );
        led.position.set(0.14 + l * 0.055, yU, d / 2 + 0.024);
        rack.add(led);
        this.leds.push({ mesh: led, fase: Math.random() * 10 });
      }
    }

    const puerta = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.12, 0.015), matVidrio);
    puerta.position.set(0, h / 2, d / 2 + 0.035);
    rack.add(puerta);

    return rack;
  },

  // ---------------- PANTALLAS LATERALES EMPOTRADAS ----------------
  crearPantallaLateral: function (x, y, z, rotY, titulo, lineas, matMarco) {
    const cont = new THREE.Group();
    cont.position.set(x, y, z);
    cont.rotation.y = rotY;

    const marco = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.85, 0.05), matMarco);
    cont.add(marco);

    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 660;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#061526';
    ctx.fillRect(0, 0, 512, 660);
    ctx.fillStyle = '#0c2747';
    ctx.fillRect(0, 0, 512, 86);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 82, 512, 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px Arial';
    ctx.fillText(titulo, 28, 54);

    // Icono grafico de chip
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(156, 130, 200, 140);
    ctx.fillStyle = '#0c2747';
    ctx.fillRect(160, 134, 192, 132);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('UTEG-LAB', 256, 208);

    ctx.textAlign = 'left';
    lineas.forEach((txt, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#e2e8f0' : '#4ade80';
      ctx.font = '24px monospace';
      ctx.fillText('> ' + txt, 30, 345 + idx * 66);
    });

    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.74), new THREE.MeshBasicMaterial({ map: tex }));
    plano.position.z = 0.03;
    cont.add(plano);

    return cont;
  },

  // ---------------- TEXTURA DE PISTAS DE CIRCUITO PCB ILUMINADAS ----------------
  crearTexturaCircuitoPCB: function () {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 800;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 800);
    g.addColorStop(0, '#07172b');
    g.addColorStop(0.5, '#0c223d');
    g.addColorStop(1, '#07172b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 800);

    // Pistas tecnicas geometricas en cyan brillante
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 4;
    const rutas = [
      [[80, 40], [80, 210], [160, 290], [160, 560], [240, 640], [240, 760]],
      [[180, 40], [180, 160], [280, 260], [280, 480], [200, 560], [200, 760]],
      [[340, 40], [340, 240], [260, 320], [260, 520], [360, 620], [360, 760]],
      [[430, 80], [430, 310], [360, 380], [360, 560], [430, 630], [430, 750]],
      [[60, 420], [140, 420], [200, 480], [320, 480], [390, 410], [460, 410]]
    ];
    rutas.forEach((pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      // Nodos (vias PCB) al inicio y final
      [pts[0], pts[pts.length - 1], pts[Math.floor(pts.length / 2)]].forEach(([nx, ny]) => {
        ctx.beginPath();
        ctx.arc(nx, ny, 9, 0, Math.PI * 2);
        ctx.fillStyle = '#07172b';
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3;
        ctx.stroke();
      });
    });

    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  },

  // ---------------- TEXTURA EXTERIOR CAMPUS GUAYAQUIL ----------------
  crearTexturaExteriorGuayaquil: function () {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 384;
    const ctx = cv.getContext('2d');

    const cielo = ctx.createLinearGradient(0, 0, 0, 384);
    cielo.addColorStop(0, '#60a5fa');
    cielo.addColorStop(0.55, '#bae6fd');
    cielo.addColorStop(1, '#fef9c3');
    ctx.fillStyle = cielo;
    ctx.fillRect(0, 0, 1024, 384);

    // Nubes suaves
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    [[180, 95, 70], [230, 88, 55], [560, 75, 85], [630, 82, 60], [860, 105, 65]].forEach(([cx, cy, r]) => {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    });

    // Edificios modernos al fondo
    ctx.fillStyle = '#cbd5e1';
    [[40, 200, 110, 184], [210, 175, 130, 209], [430, 210, 150, 174], [690, 185, 125, 199], [860, 205, 130, 179]]
      .forEach(([bx, by, bw, bh]) => {
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#94a3b8';
        for (let wy = by + 16; wy < 320; wy += 24) ctx.fillRect(bx + 12, wy, bw - 24, 10);
        ctx.fillStyle = '#cbd5e1';
      });

    // Vegetacion y copas tropicales (Guayaquil)
    const verdes = ['#15803d', '#16a34a', '#22c55e'];
    for (let x = -20; x < 1060; x += 58) {
      ctx.fillStyle = verdes[Math.abs(x) % verdes.length];
      ctx.beginPath();
      ctx.arc(x, 345 + (x % 15), 48 + (x % 18), 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  },

  // ---------------- PANTALLA DE OSCILOSCOPIO ANIMADO ----------------
  dibujarOsciloscopio: function (fase) {
    const ctx = this.ctxOnda;
    const w = 1024;
    const h = 384;

    ctx.fillStyle = '#040e1a';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#092038';
    ctx.fillRect(0, 0, w, 44);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('MONITOR DE SEÑALES EN TIEMPO REAL // LAB. ELECTRÓNICA UTEG', 22, 28);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('CH1: 5.0V AC   CH2: 3.3V PWM', 690, 28);

    // Rejilla fina
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x <= w - 24; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 56); ctx.lineTo(x, h - 20); ctx.stroke();
    }
    for (let y = 56; y <= h - 20; y += 50) {
      ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(w - 24, y); ctx.stroke();
    }

    // Onda senoidal cyan con halo
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 24; x <= w - 24; x += 6) {
      const y = 212 + Math.sin(x * 0.022 + fase) * 74;
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Onda cuadrada PWM verde
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 24; x <= w - 24; x += 6) {
      const y = Math.sin(x * 0.032 - fase * 1.4) >= 0 ? 142 : 282;
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    this.texOnda.needsUpdate = true;
  },

  // ---------------- COLISIONES AUTOMATICAS (class="solido") ----------------
  crearColisiones: function (W, D, H) {
    const escena = this.el.sceneEl;
    const limites = [
      { pos: `0 ${H / 2} ${-D / 2}`, w: W, h: H, d: 0.25 },
      { pos: `0 ${H / 2} ${D / 2}`, w: W, h: H, d: 0.25 },
      { pos: `${-W / 2} ${H / 2} 0`, w: 0.25, h: H, d: D },
      { pos: `${W / 2} ${H / 2} 0`, w: 0.25, h: H, d: D },
      // Gabinetes izquierdos y racks traseros
      { pos: `${-W / 2 + 0.28} 1.25 0`, w: 0.56, h: 2.5, d: 6.8 },
      { pos: `-4.35 1.1 ${D / 2 - 0.42}`, w: 0.9, h: 2.2, d: 0.72 },
      { pos: `4.35 1.1 ${D / 2 - 0.42}`, w: 0.9, h: 2.2, d: 0.72 }
    ];

    limites.forEach((c) => {
      const box = document.createElement('a-box');
      box.classList.add('solido');
      box.setAttribute('position', c.pos);
      box.setAttribute('width', c.w);
      box.setAttribute('height', c.h);
      box.setAttribute('depth', c.d);
      box.setAttribute('visible', 'false');
      escena.appendChild(box);
    });

    if (window.MotorVR && window.MotorVR.recalcularColisiones) {
      setTimeout(() => window.MotorVR.recalcularColisiones(), 250);
    }
  },

  tick: function (tiempo) {
    if (tiempo - this.ultimoTickLed > 180) {
      this.ultimoTickLed = tiempo;
      for (let i = 0; i < this.leds.length; i++) {
        const item = this.leds[i];
        item.mesh.visible = Math.sin(tiempo * 0.008 + item.fase) > -0.35;
      }
    }
    if (tiempo - this.ultimoTickOnda > 85) {
      this.ultimoTickOnda = tiempo;
      this.faseOnda += 0.14;
      this.dibujarOsciloscopio(this.faseOnda);
    }
  }
});