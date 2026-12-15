// ================= LABORATORIO DE ELECTRONICA MODERNO (SIN LOGOS, CENTRO LIBRE) =================
// Dimensiones: 12m (X) x 12m (Z) x 3.8m (Y)

AFRAME.registerComponent('sala-electronica-modelo', {
  init: function () {
    try {
      const W = 12;
      const D = 12;
      const H = 3.8;
      const grupo = new THREE.Group();

      this.faseOnda = 0;
      this.ultimoTick = 0;

      const srgb = (tex) => {
        if (tex && 'colorSpace' in tex && THREE.SRGBColorSpace) {
          tex.colorSpace = THREE.SRGBColorSpace;
        }
        return tex;
      };

      // ---------------- MATERIALES BASE (PALETA DE LA IMAGEN) ----------------
      const matBlanco = new THREE.MeshStandardMaterial({ color: '#eceee9', roughness: 0.72, metalness: 0.04 });
      const matCrema = new THREE.MeshStandardMaterial({ color: '#e2e0da', roughness: 0.75, metalness: 0.04 });
      const matZocalo = new THREE.MeshStandardMaterial({ color: '#5c636b', roughness: 0.55, metalness: 0.15 });
      const matAzulMarino = new THREE.MeshStandardMaterial({ color: '#1d324c', roughness: 0.62, metalness: 0.12 });
      const matMarcoGris = new THREE.MeshStandardMaterial({ color: '#394149', roughness: 0.38, metalness: 0.62 });
      const matMetalOscuro = new THREE.MeshStandardMaterial({ color: '#1f252c', roughness: 0.42, metalness: 0.55 });
      const matAluminio = new THREE.MeshStandardMaterial({ color: '#b4bcc4', roughness: 0.38, metalness: 0.65 });
      const matCanalTecho = new THREE.MeshStandardMaterial({ color: '#bfc5cc', roughness: 0.8, metalness: 0.1 });
      const matLedBlanco = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const matVidrioOscuro = new THREE.MeshStandardMaterial({
        color: '#8aa4b8',
        transparent: true,
        opacity: 0.22,
        roughness: 0.08,
        metalness: 0.85
      });
      const matVidrioVentana = new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.12,
        roughness: 0.05,
        metalness: 0.85
      });

      const texEquipos = srgb(this.crearTexturaEquiposRack());
      const texTechoGrid = srgb(this.crearTexturaTechoAcustico());
      const matTechoGrid = new THREE.MeshStandardMaterial({ map: texTechoGrid, roughness: 0.82, metalness: 0.04 });

      // ---------------- 1. PISO DE BALDOSAS ANTIESTATICAS GRIS CLARO ----------------
      const texPiso = srgb(this.crearTexturaPiso());
      const piso = new THREE.Mesh(
        new THREE.PlaneGeometry(W, D),
        new THREE.MeshStandardMaterial({ map: texPiso, roughness: 0.34, metalness: 0.12 })
      );
      piso.rotation.x = -Math.PI / 2;
      grupo.add(piso);

      // ---------------- 2. TECHO ACUSTICO + 2 CANALES INDUSTRIALES + LEDS LINEALES ----------------
      const hCanal = H + 0.28;

      // 3 Franjas de cielo raso blanco suspendido
      const franjasTecho = [
        { x: -4.4, w: 3.2 },
        { x: 0.0,  w: 3.0 },
        { x: 4.4,  w: 3.2 }
      ];
      franjasTecho.forEach((f) => {
        const techoF = new THREE.Mesh(new THREE.PlaneGeometry(f.w, D), matTechoGrid);
        techoF.rotation.x = Math.PI / 2;
        techoF.position.set(f.x, H, 0);
        grupo.add(techoF);
      });

      // 2 Canales tecnicos rehundidos con bandejas portacables y tuberias
      [-2.15, 2.15].forEach((cx) => {
        const fondoCanal = new THREE.Mesh(new THREE.PlaneGeometry(1.3, D), matCanalTecho);
        fondoCanal.rotation.x = Math.PI / 2;
        fondoCanal.position.set(cx, hCanal, 0);
        grupo.add(fondoCanal);

        // Paredes laterales del rehundido del techo
        [-0.65, 0.65].forEach((dx) => {
          const borde = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, D), matBlanco);
          borde.position.set(cx + dx, H + 0.14, 0);
          grupo.add(borde);
        });

        // Bandeja portacables metalica
        const bandeja = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, D - 0.2), matAluminio);
        bandeja.position.set(cx - 0.18, H + 0.12, 0);
        grupo.add(bandeja);

        // Travesanos de la bandeja cada 0.8m
        for (let tz = -5.5; tz <= 5.5; tz += 0.8) {
          const trav = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.05, 0.04), matMarcoGris);
          trav.position.set(cx - 0.18, H + 0.12, tz);
          grupo.add(trav);
        }

        // Tuberia electrica / HVAC paralela
        const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, D - 0.2, 10), matBlanco);
        tubo.rotation.x = Math.PI / 2;
        tubo.position.set(cx + 0.28, H + 0.16, 0);
        grupo.add(tubo);
      });

      // Tiras LED lineales blancas (5 filas longitudinales, igual que la imagen)
      [-5.15, -3.15, 0, 3.15, 5.15].forEach((lx) => {
        [-3.9, -1.2, 1.5, 4.2].forEach((lz) => {
          const tira = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 2.05), matLedBlanco);
          tira.position.set(lx, H - 0.012, lz);
          grupo.add(tira);
        });
      });

      // Cassettes de aire acondicionado empotrados en el techo
      [-4.2, 4.2].forEach((ax) => {
        [-2.8, 2.6].forEach((az) => {
          const acMarco = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.92), matBlanco);
          acMarco.position.set(ax, H - 0.015, az);
          grupo.add(acMarco);
          const acCentro = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.62), matCanalTecho);
          acCentro.position.set(ax, H - 0.018, az);
          grupo.add(acCentro);
        });
      });

      // ---------------- 3. PARED DEL FONDO (Z = -6): 2 NICHOS AZULES + PANTALLA OSCILOSCOPIO ----------------
      const paredFondo = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.2), matBlanco);
      paredFondo.position.set(0, H / 2, -D / 2 - 0.1);
      grupo.add(paredFondo);

      // Zona central de la pared del fondo (paneles horizontales crema y blanco limpio)
      const panelInf = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.9, 0.03), matCrema);
      panelInf.position.set(0, 0.55, -D / 2 + 0.015);
      grupo.add(panelInf);

      const panelMed = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.85, 0.035), matBlanco);
      panelMed.position.set(0, 1.92, -D / 2 + 0.018);
      grupo.add(panelMed);

      const panelSup = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.96, 0.03), matCrema);
      panelSup.position.set(0, 3.32, -D / 2 + 0.015);
      grupo.add(panelSup);

      // Zocalo gris inferior
      const zocaloFondo = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.04), matZocalo);
      zocaloFondo.position.set(0, 0.06, -D / 2 + 0.02);
      grupo.add(zocaloFondo);

      // Nichos azul marino izquierdo y derecho con racks de 3 cuerpos empotrados
      [-4.55, 4.55].forEach((nx) => {
        // Respaldo azul marino completo
        const fondoAzul = new THREE.Mesh(new THREE.BoxGeometry(2.9, H, 0.04), matAzulMarino);
        fondoAzul.position.set(nx, H / 2, -D / 2 + 0.02);
        grupo.add(fondoAzul);

        // Cabezal superior azul marino sobresaliendo sobre el rack
        const cabezalAzul = new THREE.Mesh(new THREE.BoxGeometry(2.9, H - 2.48, 0.58), matAzulMarino);
        cabezalAzul.position.set(nx, 2.48 + (H - 2.48) / 2, -D / 2 + 0.29);
        grupo.add(cabezalAzul);

        // Pilares laterales del nicho
        [-1.38, 1.38].forEach((dx) => {
          const pilarN = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.58), matAzulMarino);
          pilarN.position.set(nx + dx, 1.24, -D / 2 + 0.29);
          grupo.add(pilarN);
        });

        // Rack de 3 puertas acristaladas con instrumentacion
        grupo.add(this.crearRack3Cuerpos(nx, -D / 2 + 0.28, 0, 2.58, 2.44, 0.52, matMarcoGris, matMetalOscuro, matVidrioOscuro, texEquipos));
      });

      // Pantalla panoramica oscura con ondas de osciloscopio animadas (SIN TEXTO)
      const marcoScreen = new THREE.Mesh(new THREE.BoxGeometry(3.52, 1.74, 0.07), matMetalOscuro);
      marcoScreen.position.set(0, 1.88, -D / 2 + 0.05);
      grupo.add(marcoScreen);

      this.canvasOnda = document.createElement('canvas');
      this.canvasOnda.width = 1024;
      this.canvasOnda.height = 512;
      this.ctxOnda = this.canvasOnda.getContext('2d');
      this.texOnda = srgb(new THREE.CanvasTexture(this.canvasOnda));
      this.dibujarOsciloscopio(0);

      const pantalla = new THREE.Mesh(
        new THREE.PlaneGeometry(3.38, 1.60),
        new THREE.MeshBasicMaterial({ map: this.texOnda })
      );
      pantalla.position.set(0, 1.88, -D / 2 + 0.09);
      grupo.add(pantalla);

      // ---------------- 4. PARED IZQUIERDA (X = -6): VENTANALES + RACK INTERMEDIO ----------------
      // Fondo exterior luminoso con palmeras y luz de dia detras de los ventanales
      const vistaExt = new THREE.Mesh(
        new THREE.PlaneGeometry(D + 2, H + 1),
        new THREE.MeshBasicMaterial({ map: srgb(this.crearTexturaExterior()) })
      );
      vistaExt.rotation.y = Math.PI / 2;
      vistaExt.position.set(-W / 2 - 0.65, H / 2, 0);
      grupo.add(vistaExt);

      // Dintel superior y murete bajo continuos en pared izquierda
      const dintelIzq = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.45, D), matBlanco);
      dintelIzq.position.set(-W / 2 - 0.1, H - 0.225, 0);
      grupo.add(dintelIzq);

      const mureteIzq = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, D), matBlanco);
      mureteIzq.position.set(-W / 2 - 0.1, 0.11, 0);
      grupo.add(mureteIzq);

      // Pilares blancos solido entre ventanales
      // 1) Esquina fondo (-6 a -5.2)
      const pilarIzq1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, H, 0.8), matBlanco);
      pilarIzq1.position.set(-W / 2 - 0.08, H / 2, -5.6);
      grupo.add(pilarIzq1);

      // 2) Muro central izquierdo (-3.6 a +0.2) que sostiene el rack de 3 puertas
      const muroIzqCentro = new THREE.Mesh(new THREE.BoxGeometry(0.28, H, 3.8), matBlanco);
      muroIzqCentro.position.set(-W / 2 - 0.08, H / 2, -1.7);
      grupo.add(muroIzqCentro);

      const zocIzqCentro = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 3.8), matZocalo);
      zocIzqCentro.position.set(-W / 2 + 0.06, 0.06, -1.7);
      grupo.add(zocIzqCentro);

      // Rack de 3 puertas empotrado en pared izquierda
      grupo.add(this.crearRack3Cuerpos(-W / 2 + 0.26, -1.7, Math.PI / 2, 2.38, 2.44, 0.48, matMarcoGris, matMetalOscuro, matVidrioOscuro, texEquipos));

      // 3) Esquina frontal (+5.4 a +6.0)
      const pilarIzq2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, H, 0.6), matBlanco);
      pilarIzq2.position.set(-W / 2 - 0.08, H / 2, 5.7);
      grupo.add(pilarIzq2);

      // Ventana pequena trasera (Z: -5.2 a -3.6) y Ventanal grande frontal (Z: +0.2 a +5.4)
      grupo.add(this.crearVentanal(-W / 2 - 0.05, -4.4, 1.6, 3.12, 2, matMarcoGris, matVidrioVentana));
      grupo.add(this.crearVentanal(-W / 2 - 0.05,  2.8, 5.2, 3.12, 3, matMarcoGris, matVidrioVentana));

      // ---------------- 5. PARED DERECHA (X = +6): 2 BLOQUES DE RACKS CON CABEZAL AZUL MARINO ----------------
      const paredDer = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, D), matBlanco);
      paredDer.position.set(W / 2 + 0.1, H / 2, 0);
      grupo.add(paredDer);

      const zocDer = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, D), matZocalo);
      zocDer.position.set(W / 2 - 0.02, 0.06, 0);
      grupo.add(zocDer);

      // Pilar blanco divisor central derecho (Z: -1.1 a +0.6)
      const pilarDerCentro = new THREE.Mesh(new THREE.BoxGeometry(0.54, H, 1.65), matBlanco);
      pilarDerCentro.position.set(W / 2 - 0.27, H / 2, -0.25);
      grupo.add(pilarDerCentro);

      // Bloque 1 derecho (hacia el fondo, Z = -3.15)
      const cabezalDer1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, H - 2.48, 3.2), matAzulMarino);
      cabezalDer1.position.set(W / 2 - 0.28, 2.48 + (H - 2.48) / 2, -3.15);
      grupo.add(cabezalDer1);
      grupo.add(this.crearRack3Cuerpos(W / 2 - 0.27, -3.15, -Math.PI / 2, 2.95, 2.44, 0.52, matMarcoGris, matMetalOscuro, matVidrioOscuro, texEquipos));

      // Bloque 2 derecho (mas cerca del espectador, Z = +2.65)
      const cabezalDer2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, H - 2.48, 3.9), matAzulMarino);
      cabezalDer2.position.set(W / 2 - 0.28, 2.48 + (H - 2.48) / 2, 2.65);
      grupo.add(cabezalDer2);
      grupo.add(this.crearRack3Cuerpos(W / 2 - 0.27, 2.65, -Math.PI / 2, 3.55, 2.44, 0.52, matMarcoGris, matMetalOscuro, matVidrioOscuro, texEquipos));

      // ---------------- 6. PARED TRASERA (Z = +6): ACCESO DOBLE DE VIDRIO ----------------
      const paredTrasIzq = new THREE.Mesh(new THREE.BoxGeometry(4.8, H, 0.2), matBlanco);
      paredTrasIzq.position.set(-3.6, H / 2, D / 2 + 0.1);
      grupo.add(paredTrasIzq);

      const paredTrasDer = new THREE.Mesh(new THREE.BoxGeometry(4.8, H, 0.2), matBlanco);
      paredTrasDer.position.set(3.6, H / 2, D / 2 + 0.1);
      grupo.add(paredTrasDer);

      const dintelPuerta = new THREE.Mesh(new THREE.BoxGeometry(2.4, H - 2.5, 0.2), matBlanco);
      dintelPuerta.position.set(0, 2.5 + (H - 2.5) / 2, D / 2 + 0.1);
      grupo.add(dintelPuerta);

      const zocTras = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 0.04), matZocalo);
      zocTras.position.set(0, 0.06, D / 2 - 0.02);
      grupo.add(zocTras);

      // Puerta doble acristalada minimalista
      const marcoPuertaSup = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.08, 0.14), matMarcoGris);
      marcoPuertaSup.position.set(0, 2.5, D / 2 - 0.01);
      grupo.add(marcoPuertaSup);

      [-1.2, 0, 1.2].forEach((px) => {
        const poste = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.5, 0.12), matMarcoGris);
        poste.position.set(px, 1.25, D / 2 - 0.01);
        grupo.add(poste);
      });

      [-0.6, 0.6].forEach((hx) => {
        const hoja = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.42, 0.025), matVidrioOscuro);
        hoja.position.set(hx, 1.22, D / 2 - 0.01);
        grupo.add(hoja);

        const manija = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 8), matAluminio);
        manija.position.set(hx > 0 ? 0.12 : -0.12, 1.15, D / 2 - 0.07);
        grupo.add(manija);
      });

      this.el.setObject3D('mesh', grupo);
      this.crearColisiones(W, D, H);
    } catch (err) {
      console.error('Error creando sala-electronica-modelo:', err);
    }
  },

  // ---------------- SUB-MODELO: RACK DE 3 PUERTAS ACRISTALADAS ----------------
  crearRack3Cuerpos: function (x, z, rotY, ancho, alto, prof, matMarco, matOscuro, matVidrio, texEquipos) {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;

    // Caja principal metalica oscura
    const caja = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, prof), matOscuro);
    caja.position.y = alto / 2;
    rack.add(caja);

    // 3 Puertas con detalle de instrumentacion electronica + marco gris + cristal
    const anchoCol = (ancho - 0.12) / 3;
    for (let i = 0; i < 3; i++) {
      const cx = -ancho / 2 + 0.06 + anchoCol * (i + 0.5);

      // Frente interior con equipos dibujados en alta definicion
      const panelEq = new THREE.Mesh(
        new THREE.PlaneGeometry(anchoCol - 0.08, alto - 0.16),
        new THREE.MeshStandardMaterial({ map: texEquipos, roughness: 0.45, metalness: 0.35 })
      );
      panelEq.position.set(cx, alto / 2, prof / 2 + 0.004);
      rack.add(panelEq);

      // Marco de puerta de aluminio gris oscuro
      const bSup = new THREE.Mesh(new THREE.BoxGeometry(anchoCol - 0.02, 0.05, 0.03), matMarco);
      bSup.position.set(cx, alto - 0.035, prof / 2 + 0.018);
      rack.add(bSup);

      const bInf = new THREE.Mesh(new THREE.BoxGeometry(anchoCol - 0.02, 0.06, 0.03), matMarco);
      bInf.position.set(cx, 0.04, prof / 2 + 0.018);
      rack.add(bInf);

      [-1, 1].forEach((lado) => {
        const bLat = new THREE.Mesh(new THREE.BoxGeometry(0.04, alto - 0.04, 0.03), matMarco);
        bLat.position.set(cx + lado * (anchoCol / 2 - 0.03), alto / 2, prof / 2 + 0.018);
        rack.add(bLat);
      });

      // Vidrio tintado de la puerta
      const cristal = new THREE.Mesh(new THREE.PlaneGeometry(anchoCol - 0.09, alto - 0.14), matVidrio);
      cristal.position.set(cx, alto / 2, prof / 2 + 0.024);
      rack.add(cristal);

      // Manija vertical fina
      const manija = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.22, 0.025), matOscuro);
      manija.position.set(cx + anchoCol / 2 - 0.06, 1.15, prof / 2 + 0.035);
      rack.add(manija);
    }

    return rack;
  },

  // ---------------- SUB-MODELO: VENTANAL CON PERFILES DE ALUMINIO ----------------
  crearVentanal: function (x, zCentro, anchoZ, altoY, columnas, matMarco, matVidrio) {
    const v = new THREE.Group();
    const yBase = 0.22;
    v.position.set(x, yBase + altoY / 2, zCentro);

    const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(anchoZ, altoY), matVidrio);
    vidrio.rotation.y = Math.PI / 2;
    v.add(vidrio);

    // Marco perimetral + travesanos horizontales
    [altoY / 2, -altoY / 2, -altoY * 0.18, altoY * 0.28].forEach((hy) => {
      const barraH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.065, anchoZ + 0.06), matMarco);
      barraH.position.y = hy;
      v.add(barraH);
    });

    // Parteluces verticales
    for (let i = 0; i <= columnas; i++) {
      const pz = -anchoZ / 2 + (anchoZ / columnas) * i;
      const barraV = new THREE.Mesh(new THREE.BoxGeometry(0.14, altoY + 0.06, 0.075), matMarco);
      barraV.position.z = pz;
      v.add(barraV);
    }

    return v;
  },

  // ---------------- TEXTURA: PISO DE BALDOSAS ANTIESTATICAS ----------------
  crearTexturaPiso: function () {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 1024;
    const ctx = cv.getContext('2d');

    // Fondo gris claro con leve luz central (simula reflejo suave del techo)
    const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 720);
    grad.addColorStop(0, '#dadde0');
    grad.addColorStop(0.65, '#c7cbd0');
    grad.addColorStop(1, '#adb3ba');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 1024);

    // Baldosas grandes (12x12) con sutil variacion de tono
    const n = 12;
    const paso = 1024 / n;
    for (let gx = 0; gx < n; gx++) {
      for (let gy = 0; gy < n; gy++) {
        const delta = ((gx * 7 + gy * 13) % 5) - 2;
        ctx.fillStyle = delta > 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.025)';
        ctx.fillRect(gx * paso + 2, gy * paso + 2, paso - 4, paso - 4);
      }
    }

    // Juntas limpias de baldosa
    ctx.strokeStyle = 'rgba(110, 118, 128, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= n; i++) {
      const p = i * paso;
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(1024, p); ctx.stroke();
    }

    // Reflejo difuso sutil de las filas de luces LED del techo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    [130, 320, 512, 704, 894].forEach((rx) => {
      ctx.fillRect(rx - 22, 60, 44, 904);
    });

    return new THREE.CanvasTexture(cv);
  },

  // ---------------- TEXTURA: CIELO RASO ACUSTICO ----------------
  crearTexturaTechoAcustico: function () {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#e7eaee';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#c5ccd4';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    return tex;
  },

  // ---------------- TEXTURA: EQUIPOS DENTRO DE LOS RACKS DE INSTRUMENTACION ----------------
  crearTexturaEquiposRack: function () {
    const cv = document.createElement('canvas');
    cv.width = 384;
    cv.height = 1024;
    const ctx = cv.getContext('2d');

    ctx.fillStyle = '#181e24';
    ctx.fillRect(0, 0, 384, 1024);

    // 7 Modulos apilados (osciloscopios, fuentes DC, analizadores, generadores)
    for (let m = 0; m < 7; m++) {
      const y = 18 + m * 142;
      const claro = m % 2 === 0;
      ctx.fillStyle = claro ? '#cfd5dc' : '#2a323b';
      ctx.fillRect(18, y, 348, 122);

      // Marco interior del equipo
      ctx.strokeStyle = '#11161b';
      ctx.lineWidth = 4;
      ctx.strokeRect(18, y, 348, 122);

      // Pantalla del instrumento (osciloscopio o display digital)
      ctx.fillStyle = '#091521';
      ctx.fillRect(36, y + 18, 152, 84);

      if (m % 2 === 0) {
        // Mini onda en pantalla
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let px = 42; px < 182; px += 4) {
          const py = y + 60 + Math.sin(px * 0.14 + m) * 22;
          if (px === 42) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else {
        // Lectura de barras / segmentos
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(48, y + 36, 46, 14);
        ctx.fillRect(106, y + 36, 46, 14);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(48, y + 66, 90, 12);
      }

      // Perillas giratorias y conectores BNC a la derecha
      for (let b = 0; b < 6; b++) {
        const bx = 216 + (b % 3) * 44;
        const by = y + 34 + Math.floor(b / 3) * 48;
        ctx.beginPath();
        ctx.arc(bx, by, 13, 0, Math.PI * 2);
        ctx.fillStyle = claro ? '#475569' : '#94a3b8';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(bx, by, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
      }

      // Pequenos LEDs de estado
      ctx.fillStyle = m % 3 === 0 ? '#22c55e' : '#38bdf8';
      ctx.fillRect(338, y + 22, 10, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(338, y + 40, 10, 10);
    }

    return new THREE.CanvasTexture(cv);
  },

  // ---------------- TEXTURA: EXTERIOR LUMINOSO CON PALMERAS ----------------
  crearTexturaExterior: function () {
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 512;
    const ctx = cv.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#dbeafe');
    grad.addColorStop(0.45, '#f0f9ff');
    grad.addColorStop(1, '#e2f4e5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Folaje luminoso suave (palmeras y arboles exteriores)
    const tonos = ['#86efac', '#4ade80', '#22c55e', '#16a34a'];
    for (let i = 0; i < 18; i++) {
      const cx = i * 62 + 15;
      const cy = 285 + (i % 3) * 35;
      ctx.fillStyle = tonos[i % tonos.length];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, 78 + (i % 4) * 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Siluetas de hojas de palmera
    ctx.strokeStyle = 'rgba(22, 163, 74, 0.45)';
    ctx.lineWidth = 8;
    [180, 520, 840].forEach((px) => {
      for (let a = -2.2; a <= 0.6; a += 0.45) {
        ctx.beginPath();
        ctx.moveTo(px, 240);
        ctx.quadraticCurveTo(px + Math.cos(a) * 90, 190, px + Math.cos(a) * 150, 240 + Math.sin(a) * 85);
        ctx.stroke();
      }
    });

    return new THREE.CanvasTexture(cv);
  },

  // ---------------- ANIMACION DE PANTALLA DE OSCILOSCOPIO (SIN TEXTO) ----------------
  dibujarOsciloscopio: function (fase) {
    const ctx = this.ctxOnda;
    const w = 1024;
    const h = 512;

    ctx.fillStyle = '#0d1721';
    ctx.fillRect(0, 0, w, h);

    // Rejilla tecnica sutil
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x <= w - 24; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, h - 24); ctx.stroke();
    }
    for (let y = 24; y <= h - 24; y += 48) {
      ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(w - 24, y); ctx.stroke();
    }

    // Linea divisoria horizontal central
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
    ctx.beginPath(); ctx.moveTo(24, h / 2); ctx.lineTo(w - 24, h / 2); ctx.stroke();

    // Onda superior (cyan brillante, suave con modulacion al final)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let x = 32; x <= w - 32; x += 5) {
      const progreso = (x - 32) / (w - 64);
      const ruido = progreso > 0.72 ? Math.sin(x * 0.16 + fase * 3) * 32 : 0;
      const y = 140 + Math.sin(x * 0.026 + fase) * 58 + ruido;
      if (x === 32) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Onda inferior (verde menta, pulso modulado)
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    for (let x = 32; x <= w - 32; x += 4) {
      const env = Math.sin(x * 0.015 - fase * 0.8);
      const y = 370 + Math.sin(x * 0.11 + fase * 2.2) * 52 * Math.abs(env);
      if (x === 32) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    this.texOnda.needsUpdate = true;
  },

  // ---------------- COLISIONES INVISIBLES (class="solido") ----------------
  crearColisiones: function (W, D, H) {
    const escena = this.el.sceneEl;
    if (!escena) return;
    const limites = [
      { pos: `0 ${H / 2} ${-D / 2 + 0.32}`, w: W, h: H, d: 0.64 },
      { pos: `0 ${H / 2} ${D / 2}`, w: W, h: H, d: 0.3 },
      { pos: `${-W / 2 + 0.25} ${H / 2} 0`, w: 0.5, h: H, d: D },
      { pos: `${W / 2 - 0.28} ${H / 2} 0`, w: 0.56, h: H, d: D }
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

    if (window.MotorVR && typeof window.MotorVR.recalcularColisiones === 'function') {
      setTimeout(() => window.MotorVR.recalcularColisiones(), 250);
    }
  },

  tick: function (tiempo) {
    if (!this.ctxOnda || tiempo - this.ultimoTick < 80) return;
    this.ultimoTick = tiempo;
    this.faseOnda += 0.12;
    this.dibujarOsciloscopio(this.faseOnda);
  }
});