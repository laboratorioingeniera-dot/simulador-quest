// ================= LABORATORIO DE ELECTRONICA UTEG GUAYAQUIL (ESCALA 1:1) =================
// Dimensiones interiores: 16m (ancho X) x 12m (fondo Z) x 4.2m (alto Y)
// Centro completamente libre para caminar y ubicar retos (X: -6 a 6, Z: -4.5 a 4.5)

AFRAME.registerComponent('laboratorio-electronica-uteg', {
  init: function () {
    const W = 16;
    const D = 12;
    const H = 4.2;
    const grupo = new THREE.Group();

    this.leds = [];
    this.ultimoTickLed = 0;
    this.faseOnda = 0;
    this.ultimoTickOnda = 0;

    const configurarColorSpace = (tex) => {
      if ('colorSpace' in tex && THREE.SRGBColorSpace) {
        tex.colorSpace = THREE.SRGBColorSpace;
      }
      return tex;
    };

    // ---------------- MATERIALES COMPARTIDOS ----------------
    const matPared = new THREE.MeshStandardMaterial({ color: '#edf2f7', roughness: 0.72, metalness: 0.05 });
    const matAzulUteg = new THREE.MeshStandardMaterial({ color: '#0b2545', roughness: 0.5, metalness: 0.15 });
    const matRojoUteg = new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.4, metalness: 0.2 });
    const matCyan = new THREE.MeshStandardMaterial({
      color: '#0ea5e9',
      emissive: '#0284c7',
      emissiveIntensity: 0.45
    });
    const matAluminio = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.78 });
    const matMetalOscuro = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 });
    const matNegro = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.55 });
    const matVidrio = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.18,
      roughness: 0.08,
      metalness: 0.85
    });
    const matLedTecho = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 1.0
    });

    // ---------------- 1. PISO TECNICO ANTIESTATICO (16m x 12m) ----------------
    const canvasPiso = document.createElement('canvas');
    canvasPiso.width = 512;
    canvasPiso.height = 512;
    const ctxPiso = canvasPiso.getContext('2d');
    ctxPiso.fillStyle = '#cfd8e3';
    ctxPiso.fillRect(0, 0, 512, 512);
    ctxPiso.strokeStyle = '#aebbc9';
    ctxPiso.lineWidth = 4;
    ctxPiso.strokeRect(2, 2, 508, 508);
    ctxPiso.strokeStyle = '#bcc7d4';
    ctxPiso.lineWidth = 2;
    ctxPiso.beginPath();
    ctxPiso.moveTo(256, 0); ctxPiso.lineTo(256, 512);
    ctxPiso.moveTo(0, 256); ctxPiso.lineTo(512, 256);
    ctxPiso.stroke();

    const texPiso = configurarColorSpace(new THREE.CanvasTexture(canvasPiso));
    texPiso.wrapS = THREE.RepeatWrapping;
    texPiso.wrapT = THREE.RepeatWrapping;
    texPiso.repeat.set(8, 6);

    const piso = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.38, metalness: 0.15 })
    );
    piso.rotation.x = -Math.PI / 2;
    grupo.add(piso);

    // Delimitacion sutil de zona abierta central en el piso
    const matLineaPiso = new THREE.MeshBasicMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.55 });
    const bordesPiso = [
      { w: 12.6, d: 0.05, x: 0, z: -4.5 },
      { w: 12.6, d: 0.05, x: 0, z: 4.5 },
      { w: 0.05, d: 9.0, x: -6.3, z: 0 },
      { w: 0.05, d: 9.0, x: 6.3, z: 0 }
    ];
    bordesPiso.forEach((b) => {
      const linea = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.d), matLineaPiso);
      linea.rotation.x = -Math.PI / 2;
      linea.position.set(b.x, 0.004, b.z);
      grupo.add(linea);
    });

    // ---------------- 2. TECHO TECNICO, PANELES LED Y BANDEJAS PORTACABLES ----------------
    const techo = new THREE.Mesh(
      new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.85 })
    );
    techo.rotation.x = Math.PI / 2;
    techo.position.y = H;
    grupo.add(techo);

    // Vigas transversales
    [-4, 0, 4].forEach((vz) => {
      const viga = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.24), matAluminio);
      viga.position.set(0, H - 0.08, vz);
      grupo.add(viga);
    });

    // 2 Bandejas portacables industriales
    [-3.6, 3.6].forEach((bx) => {
      const bandeja = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, D - 0.6), matMetalOscuro);
      bandeja.position.set(bx, H - 0.22, 0);
      grupo.add(bandeja);
    });

    // Paneles LED empotrados (3 filas x 4 columnas)
    [-5.4, -1.8, 1.8, 5.4].forEach((lx) => {
      [-3.5, 0, 3.5].forEach((lz) => {
        const marco = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.68), matAluminio);
        marco.position.set(lx, H - 0.02, lz);
        grupo.add(marco);

        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.58), matLedTecho);
        panel.rotation.x = Math.PI / 2;
        panel.position.set(lx, H - 0.042, lz);
        grupo.add(panel);
      });
    });

    // ---------------- 3. PARED FRONTAL (Z = -6): MURO INSTITUCIONAL UTEG + PANTALLA LED ----------------
    const paredFondo = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.2), matPared);
    paredFondo.position.set(0, H / 2, -D / 2 - 0.1);
    grupo.add(paredFondo);

    // Panel central azul marino UTEG y acentos rojos
    const respaldoUteg = new THREE.Mesh(new THREE.BoxGeometry(9.2, H, 0.04), matAzulUteg);
    respaldoUteg.position.set(0, H / 2, -D / 2 + 0.02);
    grupo.add(respaldoUteg);

    [-4.66, 4.66].forEach((rx) => {
      const franja = new THREE.Mesh(new THREE.BoxGeometry(0.12, H, 0.05), matRojoUteg);
      franja.position.set(rx, H / 2, -D / 2 + 0.025);
      grupo.add(franja);
    });

    // Zocalo tecnologico inferior
    const zocaloFondo = new THREE.Mesh(new THREE.BoxGeometry(W, 0.16, 0.06), matMetalOscuro);
    zocaloFondo.position.set(0, 0.08, -D / 2 + 0.03);
    grupo.add(zocaloFondo);

    // Letrero superior UTEG Guayaquil (Canvas HD con tildes)
    const canvasHeader = document.createElement('canvas');
    canvasHeader.width = 1400;
    canvasHeader.height = 200;
    const ctxH = canvasHeader.getContext('2d');
    ctxH.fillStyle = '#071b33';
    ctxH.fillRect(0, 0, 1400, 200);
    ctxH.fillStyle = '#c8102e';
    ctxH.fillRect(0, 184, 1400, 16);
    ctxH.fillStyle = '#0ea5e9';
    ctxH.fillRect(0, 0, 1400, 8);
    // Insignia geometrica UTEG
    ctxH.fillStyle = '#c8102e';
    ctxH.fillRect(55, 38, 120, 120);
    ctxH.strokeStyle = '#ffffff';
    ctxH.lineWidth = 5;
    ctxH.strokeRect(65, 48, 100, 100);
    ctxH.fillStyle = '#ffffff';
    ctxH.font = 'bold 42px Arial';
    ctxH.textAlign = 'center';
    ctxH.fillText('UTEG', 115, 112);
    // Textos principales
    ctxH.textAlign = 'left';
    ctxH.fillStyle = '#ffffff';
    ctxH.font = 'bold 54px Arial';
    ctxH.fillText('LABORATORIO DE ELECTRÓNICA', 215, 92);
    ctxH.fillStyle = '#7dd3fc';
    ctxH.font = '600 32px Arial';
    ctxH.fillText('UNIVERSIDAD TECNOLÓGICA EMPRESARIAL DE GUAYAQUIL — ECUADOR', 215, 144);

    const letreroUteg = new THREE.Mesh(
      new THREE.PlaneGeometry(7.6, 0.92),
      new THREE.MeshBasicMaterial({ map: configurarColorSpace(new THREE.CanvasTexture(canvasHeader)) })
    );
    letreroUteg.position.set(0, 3.55, -D / 2 + 0.055);
    grupo.add(letreroUteg);

    // Gran Pantalla LED interactiva con Osciloscopio animado (5.6m x 2.2m)
    const marcoPantalla = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.38, 0.08), matNegro);
    marcoPantalla.position.set(0, 1.82, -D / 2 + 0.06);
    grupo.add(marcoPantalla);

    this.canvasOnda = document.createElement('canvas');
    this.canvasOnda.width = 1024;
    this.canvasOnda.height = 420;
    this.ctxOnda = this.canvasOnda.getContext('2d');
    this.texOnda = configurarColorSpace(new THREE.CanvasTexture(this.canvasOnda));
    this.dibujarOsciloscopio(0);

    const pantallaLed = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.2),
      new THREE.MeshBasicMaterial({ map: this.texOnda })
    );
    pantallaLed.position.set(0, 1.82, -D / 2 + 0.105);
    grupo.add(pantallaLed);

    // 2 Racks de Instrumentacion Electronica en los flancos de la pared frontal
    [-6.35, 6.35].forEach((rx) => {
      grupo.add(this.crearRackInstrumentacion(rx, -D / 2 + 0.44, 0, matMetalOscuro, matNegro, matVidrio));
    });

    // ---------------- 4. PARED IZQUIERDA (X = -8): VENTANAL PANORAMICO + CANALETA ELECTRICA ----------------
    const mureteIzq = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, D), matPared);
    mureteIzq.position.set(-W / 2 - 0.1, 0.55, 0);
    grupo.add(mureteIzq);

    const dintelIzq = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, D), matPared);
    dintelIzq.position.set(-W / 2 - 0.1, H - 0.35, 0);
    grupo.add(dintelIzq);

    // Fondo exterior luminoso (cielo de Guayaquil + silueta urbana sutil)
    const canvasExt = document.createElement('canvas');
    canvasExt.width = 1024;
    canvasExt.height = 384;
    const ctxExt = canvasExt.getContext('2d');
    const grad = ctxExt.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.55, '#bae6fd');
    grad.addColorStop(1, '#f0f9ff');
    ctxExt.fillStyle = grad;
    ctxExt.fillRect(0, 0, 1024, 384);
    // Silueta sutil de edificios al horizonte
    ctxExt.fillStyle = '#94a3b8';
    const edificios = [
      [20, 230, 80, 154], [115, 250, 65, 134], [210, 210, 90, 174],
      [340, 260, 110, 124], [480, 195, 75, 189], [585, 240, 95, 144],
      [710, 220, 85, 164], [830, 255, 120, 129]
    ];
    edificios.forEach(([ex, ey, ew, eh]) => ctxExt.fillRect(ex, ey, ew, eh));
    // Franja vegetal del campus
    ctxExt.fillStyle = '#4ade80';
    ctxExt.fillRect(0, 338, 1024, 46);

    const vistaExt = new THREE.Mesh(
      new THREE.PlaneGeometry(D, 2.45),
      new THREE.MeshBasicMaterial({ map: configurarColorSpace(new THREE.CanvasTexture(canvasExt)) })
    );
    vistaExt.rotation.y = Math.PI / 2;
    vistaExt.position.set(-W / 2 - 0.22, 2.3, 0);
    grupo.add(vistaExt);

    // Vidrio del ventanal y perfiles de aluminio cada 2 metros
    const vidrioVentanal = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.4, 2.4), matVidrio);
    vidrioVentanal.rotation.y = Math.PI / 2;
    vidrioVentanal.position.set(-W / 2 - 0.02, 2.3, 0);
    grupo.add(vidrioVentanal);

    for (let z = -5.8; z <= 5.81; z += 1.933) {
      const parteluz = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.44, 0.07), matAluminio);
      parteluz.position.set(-W / 2 + 0.01, 2.3, z);
      grupo.add(parteluz);
    }
    const alfeizar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, D), matAluminio);
    alfeizar.position.set(-W / 2 + 0.04, 1.12, 0);
    grupo.add(alfeizar);

    // Canaleta electrica industrial a lo largo del murete izquierdo (tomas 110V/220V)
    const canaletaIzq = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, D - 0.8), matAluminio);
    canaletaIzq.position.set(-W / 2 + 0.04, 0.82, 0);
    grupo.add(canaletaIzq);

    for (let z = -4.5; z <= 4.5; z += 1.8) {
      const modulo = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.24), matNegro);
      modulo.position.set(-W / 2 + 0.085, 0.82, z);
      grupo.add(modulo);

      const indicador = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.025, 0.04), matRojoUteg);
      indicador.position.set(-W / 2 + 0.10, 0.82, z + 0.07);
      grupo.add(indicador);
    }

    // ---------------- 5. PARED DERECHA (X = +8): VITRINAS, TABLERO DE CIRCUITOS Y CONSOLA MURAL ----------------
    const paredDer = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, D), matPared);
    paredDer.position.set(W / 2 + 0.1, H / 2, 0);
    grupo.add(paredDer);

    // Franja horizontal institucional derecha
    const franjaDer = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, D), matAzulUteg);
    franjaDer.position.set(W / 2 - 0.015, 3.65, 0);
    grupo.add(franjaDer);

    // 2 Vitrinas acristaladas de componentes electronicos (pegadas a pared derecha)
    [-3.55, -1.75].forEach((vz) => {
      grupo.add(this.crearVitrinaComponentes(W / 2 - 0.30, vz, matAluminio, matMetalOscuro, matVidrio));
    });

    // Tablero Tecnico de Esquemas Electronicos y Normas (pegado a pared derecha)
    const marcoTablero = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 3.1), matMetalOscuro);
    marcoTablero.position.set(W / 2 - 0.03, 1.9, 1.15);
    grupo.add(marcoTablero);

    const canvasTab = document.createElement('canvas');
    canvasTab.width = 960;
    canvasTab.height = 512;
    const ctxT = canvasTab.getContext('2d');
    ctxT.fillStyle = '#061a2e';
    ctxT.fillRect(0, 0, 960, 512);
    // Cuadricula tecnica
    ctxT.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    ctxT.lineWidth = 1;
    for (let gx = 0; gx < 960; gx += 32) {
      ctxT.beginPath(); ctxT.moveTo(gx, 0); ctxT.lineTo(gx, 512); ctxT.stroke();
    }
    for (let gy = 0; gy < 512; gy += 32) {
      ctxT.beginPath(); ctxT.moveTo(0, gy); ctxT.lineTo(960, gy); ctxT.stroke();
    }
    ctxT.fillStyle = '#0b2545';
    ctxT.fillRect(0, 0, 960, 62);
    ctxT.fillStyle = '#38bdf8';
    ctxT.font = 'bold 28px Arial';
    ctxT.fillText('DIAGRAMAS DE CIRCUITOS Y SEGURIDAD ELÉCTRICA — UTEG', 28, 41);

    // Dibujo de microcontrolador y resistencias esquematicas
    ctxT.strokeStyle = '#38bdf8';
    ctxT.lineWidth = 4;
    ctxT.strokeRect(70, 120, 190, 230);
    ctxT.fillStyle = '#0f2942';
    ctxT.fillRect(72, 122, 186, 226);
    ctxT.fillStyle = '#ffffff';
    ctxT.font = 'bold 24px monospace';
    ctxT.fillText('MCU-32', 118, 225);
    ctxT.fillStyle = '#7dd3fc';
    ctxT.font = '18px monospace';
    ctxT.fillText('3.3V / 5V', 112, 260);

    // Pines del MCU
    for (let p = 0; p < 6; p++) {
      const py = 148 + p * 34;
      ctxT.strokeStyle = '#facc15';
      ctxT.beginPath(); ctxT.moveTo(260, py); ctxT.lineTo(360, py); ctxT.stroke();
      ctxT.beginPath(); ctxT.moveTo(40, py); ctxT.lineTo(70, py); ctxT.stroke();
    }
    // Formulas y normas a la derecha
    const notas = [
      'LEY DE OHM:      V = I × R',
      'POTENCIA:        P = V × I',
      'FRECUENCIA:      f = 1 / T',
      '--------------------------------',
      'NORMAS DEL LABORATORIO:',
      '1. Verificar polaridad antes de energizar.',
      '2. Usar pulsera antiestática ESD.',
      '3. Desconectar fuentes al terminar.'
    ];
    notas.forEach((txt, idx) => {
      ctxT.fillStyle = idx < 3 ? '#4ade80' : (idx === 4 ? '#facc15' : '#e2e8f0');
      ctxT.font = idx === 4 ? 'bold 22px monospace' : '20px monospace';
      ctxT.fillText(txt, 410, 130 + idx * 42);
    });

    const tableroDer = new THREE.Mesh(
      new THREE.PlaneGeometry(2.96, 1.52),
      new THREE.MeshBasicMaterial({ map: configurarColorSpace(new THREE.CanvasTexture(canvasTab)) })
    );
    tableroDer.rotation.y = -Math.PI / 2;
    tableroDer.position.set(W / 2 - 0.065, 1.9, 1.15);
    grupo.add(tableroDer);

    // Rack / Estacion mural de energia y pruebas al fondo derecho
    grupo.add(this.crearRackInstrumentacion(W / 2 - 0.42, 4.05, -Math.PI / 2, matMetalOscuro, matNegro, matVidrio));

    // ---------------- 6. PARED TRASERA (Z = +6): ACCESO DOBLE DE VIDRIO Y SEGURIDAD ----------------
    const paredTrasIzq = new THREE.Mesh(new THREE.BoxGeometry(6.8, H, 0.2), matPared);
    paredTrasIzq.position.set(-4.6, H / 2, D / 2 + 0.1);
    grupo.add(paredTrasIzq);

    const paredTrasDer = new THREE.Mesh(new THREE.BoxGeometry(6.8, H, 0.2), matPared);
    paredTrasDer.position.set(4.6, H / 2, D / 2 + 0.1);
    grupo.add(paredTrasDer);

    const dintelPuerta = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 2.55, 0.2), matPared);
    dintelPuerta.position.set(0, 2.55 + (H - 2.55) / 2, D / 2 + 0.1);
    grupo.add(dintelPuerta);

    // Puerta doble de aluminio y vidrio templado (2.4m ancho x 2.55m alto)
    const marcoSup = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.08, 0.14), matAluminio);
    marcoSup.position.set(0, 2.55, D / 2 - 0.02);
    grupo.add(marcoSup);

    [-1.2, 0, 1.2].forEach((px) => {
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.55, 0.12), matAluminio);
      poste.position.set(px, 1.275, D / 2 - 0.02);
      grupo.add(poste);
    });

    [-0.6, 0.6].forEach((hx) => {
      const hojaVidrio = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.46, 0.03), matVidrio);
      hojaVidrio.position.set(hx, 1.27, D / 2 - 0.02);
      grupo.add(hojaVidrio);

      const manija = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.55, 8), matAluminio);
      manija.position.set(hx > 0 ? 0.12 : -0.12, 1.15, D / 2 - 0.08);
      grupo.add(manija);
    });

    // Letrero luminoso SALIDA sobre la puerta
    const canvasSalida = document.createElement('canvas');
    canvasSalida.width = 320;
    canvasSalida.height = 96;
    const ctxS = canvasSalida.getContext('2d');
    ctxS.fillStyle = '#065f46';
    ctxS.fillRect(0, 0, 320, 96);
    ctxS.strokeStyle = '#34d399';
    ctxS.lineWidth = 6;
    ctxS.strokeRect(4, 4, 312, 88);
    ctxS.fillStyle = '#ffffff';
    ctxS.font = 'bold 42px Arial';
    ctxS.textAlign = 'center';
    ctxS.fillText('SALIDA', 160, 64);

    const letreroSalida = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.22),
      new THREE.MeshBasicMaterial({ map: configurarColorSpace(new THREE.CanvasTexture(canvasSalida)) })
    );
    letreroSalida.rotation.y = Math.PI;
    letreroSalida.position.set(0, 2.82, D / 2 - 0.02);
    grupo.add(letreroSalida);

    // Extintor CO2 a escala real junto a la puerta
    const cilindroExt = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.56, 14), matRojoUteg);
    cilindroExt.position.set(-2.1, 0.92, D / 2 - 0.14);
    grupo.add(cilindroExt);
    const valvulaExt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.10, 10), matNegro);
    valvulaExt.position.set(-2.1, 1.24, D / 2 - 0.14);
    grupo.add(valvulaExt);

    // Tablero electrico general a la derecha de la puerta
    const cajaBreakers = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, 0.16), matAluminio);
    cajaBreakers.position.set(2.4, 1.55, D / 2 - 0.08);
    grupo.add(cajaBreakers);

    // ---------------- 7. COLUMNAS ARQUITECTONICAS EN LAS 4 ESQUINAS ----------------
    [[-W / 2 + 0.18, -D / 2 + 0.18], [W / 2 - 0.18, -D / 2 + 0.18],
     [-W / 2 + 0.18, D / 2 - 0.18], [W / 2 - 0.18, D / 2 - 0.18]].forEach(([cx, cz]) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, H, 0.36), matAzulUteg);
      col.position.set(cx, H / 2, cz);
      grupo.add(col);
    });

    // Tira LED perimetral superior sutil
    const tiraFondo = new THREE.Mesh(new THREE.BoxGeometry(W - 0.8, 0.03, 0.03), matCyan);
    tiraFondo.position.set(0, H - 0.08, -D / 2 + 0.06);
    grupo.add(tiraFondo);

    this.el.setObject3D('mesh', grupo);
    this.crearColisiones(W, D, H);
  },

  // ---------------- SUB-MODELO: RACK DE INSTRUMENTACION ELECTRONICA ----------------
  crearRackInstrumentacion: function (x, z, rotY, matChasis, matOscuro, matVidrio) {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;

    const w = 0.86;
    const h = 2.25;
    const d = 0.68;

    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matChasis);
    cuerpo.position.y = h / 2;
    rack.add(cuerpo);

    const colores = ['#22c55e', '#38bdf8', '#facc15', '#38bdf8'];
    for (let i = 0; i < 6; i++) {
      const yMod = 0.32 + i * 0.31;
      const modulo = new THREE.Mesh(new THREE.BoxGeometry(w - 0.10, 0.24, 0.03), matOscuro);
      modulo.position.set(0, yMod, d / 2 + 0.005);
      rack.add(modulo);

      // Pantalla pequena de fuente / medidor digital
      const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.11),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#0369a1' : '#065f46' })
      );
      display.position.set(-0.20, yMod, d / 2 + 0.024);
      rack.add(display);

      // LEDs de actividad
      for (let l = 0; l < 3; l++) {
        const cHex = colores[(i + l) % colores.length];
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.012, 8, 8),
          new THREE.MeshStandardMaterial({ color: cHex, emissive: cHex, emissiveIntensity: 1.0 })
        );
        led.position.set(0.14 + l * 0.06, yMod, d / 2 + 0.025);
        rack.add(led);
        this.leds.push({ mesh: led, fase: Math.random() * 10 });
      }
    }

    const puerta = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.14, 0.015), matVidrio);
    puerta.position.set(0, h / 2, d / 2 + 0.038);
    rack.add(puerta);

    return rack;
  },

  // ---------------- SUB-MODELO: VITRINA DE COMPONENTES ELECTRONICOS ----------------
  crearVitrinaComponentes: function (x, z, matMarco, matFondo, matVidrio) {
    const vit = new THREE.Group();
    vit.position.set(x, 0, z);

    const h = 2.20;
    const largoZ = 1.48;
    const profX = 0.52;

    const fondo = new THREE.Mesh(new THREE.BoxGeometry(0.04, h, largoZ), matFondo);
    fondo.position.set(profX / 2 - 0.02, h / 2, 0);
    vit.add(fondo);

    [0.04, h - 0.04].forEach((py) => {
      const tapa = new THREE.Mesh(new THREE.BoxGeometry(profX, 0.06, largoZ), matMarco);
      tapa.position.set(0, py, 0);
      vit.add(tapa);
    });

    [-largoZ / 2 + 0.03, largoZ / 2 - 0.03].forEach((lz) => {
      const lateral = new THREE.Mesh(new THREE.BoxGeometry(profX, h, 0.05), matMarco);
      lateral.position.set(0, h / 2, lz);
      vit.add(lateral);
    });

    // 4 Repisas con cajas organizadoras ESD de componentes
    const coloresCajas = ['#0284c7', '#eab308', '#dc2626', '#475569'];
    for (let r = 0; r < 4; r++) {
      const ry = 0.45 + r * 0.44;
      const repisa = new THREE.Mesh(new THREE.BoxGeometry(profX - 0.06, 0.025, largoZ - 0.08), matMarco);
      repisa.position.set(0, ry, 0);
      vit.add(repisa);

      for (let c = 0; c < 4; c++) {
        const caja = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.16, 0.26),
          new THREE.MeshStandardMaterial({ color: coloresCajas[(r + c) % coloresCajas.length], roughness: 0.45 })
        );
        caja.position.set(0.02, ry + 0.095, -0.48 + c * 0.32);
        vit.add(caja);
      }
    }

    // Puertas frontales de vidrio (mirando hacia -X)
    const cristal = new THREE.Mesh(new THREE.BoxGeometry(0.015, h - 0.12, largoZ - 0.08), matVidrio);
    cristal.position.set(-profX / 2 + 0.01, h / 2, 0);
    vit.add(cristal);

    return vit;
  },

  // ---------------- ANIMACION DE OSCILOSCOPIO EN PANTALLA FRONTAL ----------------
  dibujarOsciloscopio: function (fase) {
    const ctx = this.ctxOnda;
    const w = 1024;
    const h = 420;

    ctx.fillStyle = '#041220';
    ctx.fillRect(0, 0, w, h);

    // Barra superior de telemetria
    ctx.fillStyle = '#0a2540';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('ANALIZADOR DE SEÑALES — LAB. ELECTRÓNICA UTEG', 22, 30);
    ctx.fillStyle = '#4ade80';
    ctx.fillText('CH1: 5.0Vpp | CH2: 3.3V PWM | 60.0 Hz', 595, 30);

    // Rejilla del osciloscopio
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.lineWidth = 1;
    for (let x = 24; x <= w - 24; x += 61) {
      ctx.beginPath(); ctx.moveTo(x, 60); ctx.lineTo(x, h - 24); ctx.stroke();
    }
    for (let y = 60; y <= h - 24; y += 56) {
      ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(w - 24, y); ctx.stroke();
    }

    // Onda senoidal (CH1 - Cyan)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 24; x <= w - 24; x += 6) {
      const y = 228 + Math.sin(x * 0.022 + fase) * 82;
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Onda cuadrada PWM (CH2 - Verde)
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 24; x <= w - 24; x += 6) {
      const s = Math.sin(x * 0.032 - fase * 1.4);
      const y = s >= 0 ? 150 : 306;
      if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    this.texOnda.needsUpdate = true;
  },

  // ---------------- CAJAS DE COLISION INVISIBLES (class="solido") ----------------
  crearColisiones: function (W, D, H) {
    const escena = this.el.sceneEl;
    const limites = [
      // 4 paredes perimetrales
      { pos: `0 ${H / 2} ${-D / 2}`, w: W, h: H, d: 0.25 },
      { pos: `0 ${H / 2} ${D / 2}`, w: W, h: H, d: 0.25 },
      { pos: `${-W / 2} ${H / 2} 0`, w: 0.25, h: H, d: D },
      { pos: `${W / 2} ${H / 2} 0`, w: 0.25, h: H, d: D },
      // Racks frontales y derecho + vitrinas derechas
      { pos: `-6.35 1.12 ${-D / 2 + 0.44}`, w: 0.95, h: 2.25, d: 0.78 },
      { pos: `6.35 1.12 ${-D / 2 + 0.44}`, w: 0.95, h: 2.25, d: 0.78 },
      { pos: `${W / 2 - 0.35} 1.12 -2.65`, w: 0.65, h: 2.25, d: 3.35 },
      { pos: `${W / 2 - 0.42} 1.12 4.05`, w: 0.78, h: 2.25, d: 0.95 }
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
    if (tiempo - this.ultimoTickLed > 170) {
      this.ultimoTickLed = tiempo;
      for (let i = 0; i < this.leds.length; i++) {
        const item = this.leds[i];
        item.mesh.material.emissiveIntensity = Math.sin(tiempo * 0.008 + item.fase) > -0.15 ? 1.1 : 0.12;
      }
    }
    if (tiempo - this.ultimoTickOnda > 80) {
      this.ultimoTickOnda = tiempo;
      this.faseOnda += 0.14;
      this.dibujarOsciloscopio(this.faseOnda);
    }
  }
});