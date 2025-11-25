// =========================
// DATOS DE TIENDAS
// =========================

const stores = [
  {
    id: "santiago",
    name: "Tienda Santiago - Flagship",
    city: "Santiago, Chile",
    description:
      "Flagship store de NeoWear para Latinoamérica. Streetwear de alto impacto, colecciones cápsula y lanzamientos exclusivos.",
    image: "./assets/img/santiago.jpg",
    mapUrl:
      "https://www.google.com/maps/place/Santiago,+Regi%C3%B3n+Metropolitana,+Chile/",
    coords: {
      lat: -33.45,
      lng: -70.66,
    },
  },
  {
    id: "lima",
    name: "Tienda Lima - Neon Coast",
    city: "Lima, Perú",
    description:
      "Concept store con curaduría de piezas urbanas, cultura digital y eventos nocturnos con DJs invitados.",
    image: "./assets/img/lima.jpg",
    mapUrl: "https://www.google.com/maps/place/Lima,+Per%C3%BA/",
    coords: {
      lat: -12.0464,
      lng: -77.0428,
    },
  },
  {
    id: "tokyo",
    name: "Tienda Tokio - Shinjuku Grid",
    city: "Tokio, Japón",
    description:
      "Mega hub de innovación con líneas tecnológicas, prendas iluminadas y colaboraciones con artistas japoneses.",
    image: "./assets/img/tokio.jpg",
    mapUrl:
      "https://www.google.com/maps/place/Shinjuku+City,+Tokio,+Jap%C3%B3n/",
    coords: {
      lat: 35.6895,
      lng: 139.6917,
    },
  },
];

// =========================
// DOM
// =========================

const hudCoordReadout = document.getElementById("hudCoordReadout");
const hudStoresCount = document.getElementById("hudStoresCount");

const modal = document.getElementById("storeModal");
const modalOverlay = document.getElementById("storeModalOverlay");
const modalCloseBtn = document.getElementById("storeModalCloseBtn");
const modalTitle = document.getElementById("storeModalTitle");
const modalCity = document.getElementById("storeModalCity");
const modalDescription = document.getElementById("storeModalDescription");
const modalImage = document.getElementById("storeModalImage");
const modalMapLink = document.getElementById("storeModalMapLink");

const navbarToggle = document.getElementById("navbarToggle");
const navbarMenu = document.getElementById("navbarMenu");

let lastFocusedElement = null;

// =========================
// THREE.JS - ESCENA TIERRA
// =========================

let scene, camera, renderer;
let earthMesh;
const markerMeshes = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

// control manual
let isDragging = false;
let lastX = 0;
let lastY = 0;
let targetRotationX = 0;
let targetRotationY = 0;
let cameraDistance = 3.0;

/**
 * Convierte lat/lon (grados) a coordenadas 3D sobre una esfera.
 */
function latLonToVector3(lat, lon, radius) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

function initEarthScene() {
  const canvas = document.getElementById("earthCanvas");
  const globeWrapper = document.getElementById("planetGlobe");
  const { clientWidth: width, clientHeight: height } = globeWrapper;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 100);
  camera.position.set(0, 0, cameraDistance);

  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Luces
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
  dirLight.position.set(5, 3, 5);
  scene.add(dirLight);

  // Esfera de la Tierra
  const earthRadius = 1;
  const earthGeo = new THREE.SphereGeometry(earthRadius, 64, 64);
  const textureLoader = new THREE.TextureLoader();

  const earthTextureUrl =
    "https://threejs.org/examples/textures/land_ocean_ice_cloud_2048.jpg";

  const earthMat = new THREE.MeshPhongMaterial({
    map: textureLoader.load(earthTextureUrl),
  });

  earthMesh = new THREE.Mesh(earthGeo, earthMat);
  scene.add(earthMesh);

  // Marcadores
  const markerGeo = new THREE.SphereGeometry(0.04, 16, 16);
  const storeColors = {
    santiago: 0x08f7fe, // neon cyan
    lima: 0xfe53bb, // neon pink
    tokyo: 0xf5f749, // neon yellow
  };

  stores.forEach((store) => {
    const color = storeColors[store.id] || 0xffffff;
    const markerMat = new THREE.MeshBasicMaterial({ color });
    const marker = new THREE.Mesh(markerGeo, markerMat);
    const pos = latLonToVector3(
      store.coords.lat,
      store.coords.lng,
      earthRadius + 0.03
    );
    marker.position.copy(pos);
    marker.userData.storeId = store.id;

    const glowGeo = new THREE.SphereGeometry(0.055, 16, 16);
    const glowMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.5,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.copy(pos);
    glow.userData.storeId = store.id;

    earthMesh.add(marker);
    earthMesh.add(glow);
    markerMeshes.push(marker, glow);
  });

  // Rotación inicial
  targetRotationY = THREE.MathUtils.degToRad(20);

  // Eventos de drag / zoom en el canvas
  canvas.style.cursor = "grab";

  canvas.addEventListener("pointerdown", (event) => {
    isDragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!isDragging) return;

    const deltaX = event.clientX - lastX;
    const deltaY = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;

    // ajustar sensibilidad
    targetRotationY += deltaX * 0.005;
    targetRotationX += deltaY * 0.005;

    // limitar inclinación en X para que no se dé vuelta raro
    const maxTilt = THREE.MathUtils.degToRad(80);
    targetRotationX = Math.max(-maxTilt, Math.min(maxTilt, targetRotationX));
  });

  canvas.addEventListener("pointerup", (event) => {
    isDragging = false;
    canvas.releasePointerCapture(event.pointerId);
    canvas.style.cursor = "grab";
  });

  canvas.addEventListener("pointerleave", () => {
    isDragging = false;
    canvas.style.cursor = "grab";
  });

  // Zoom rueda
  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const delta = event.deltaY * 0.002;
      cameraDistance += delta;
      cameraDistance = Math.min(Math.max(cameraDistance, 1.8), 4.0);
    },
    { passive: false }
  );

  // Click para raycasting
  canvas.addEventListener("click", onCanvasClick);

  // Resize
  window.addEventListener("resize", onWindowResize);

  hudStoresCount.textContent = String(stores.length);
  updateHudFromEarthRotation();
  animate();
}

function onWindowResize() {
  const globeWrapper = document.getElementById("planetGlobe");
  if (!globeWrapper || !renderer || !camera) return;

  const { clientWidth: width, clientHeight: height } = globeWrapper;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}

/**
 * Clic sobre el canvas: raycasting a marcadores
 */
function onCanvasClick(event) {
  const canvas = renderer.domElement;
  const rect = canvas.getBoundingClientRect();

  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);

  // Intersectamos con los hijos del earthMesh (marcadores)
  const intersects = raycaster.intersectObjects(markerMeshes, false);
  if (intersects.length > 0) {
    const storeId = intersects[0].object.userData.storeId;
    if (storeId) openStoreModal(storeId);
  }
}

/**
 * HUD: coordenadas "fake" basadas en la rotación de la Tierra
 */
function updateHudFromEarthRotation() {
  if (!earthMesh) return;

  const lat = THREE.MathUtils.radToDeg(targetRotationX) * -1;
  const lng = THREE.MathUtils.radToDeg(targetRotationY);

  const latNorm = ((lat + 540) % 360) - 180;
  const lngNorm = ((lng + 540) % 360) - 180;

  const latStr = `${latNorm >= 0 ? "N" : "S"} ${Math.abs(latNorm).toFixed(2)}`;
  const lngStr = `${lngNorm >= 0 ? "E" : "O"} ${Math.abs(lngNorm).toFixed(2)}`;

  hudCoordReadout.textContent = `LAT ${latStr} · LON ${lngStr}`;
}

/**
 * Loop de animación
 */
function animate() {
  requestAnimationFrame(animate);

  if (earthMesh) {
    // giro automático suave en Y
    targetRotationY += 0.0005;

    // interpolamos para que se vea suave
    earthMesh.rotation.y += (targetRotationY - earthMesh.rotation.y) * 0.1;
    earthMesh.rotation.x += (targetRotationX - earthMesh.rotation.x) * 0.1;
  }

  // cámara se acerca / aleja sólo en Z
  camera.position.set(0, 0, cameraDistance);
  camera.lookAt(0, 0, 0);

  updateHudFromEarthRotation();

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}

// =========================
// MODAL
// =========================

function findStoreById(storeId) {
  return stores.find((store) => store.id === storeId);
}

function openStoreModal(storeId) {
  const store = findStoreById(storeId);
  if (!store) return;

  lastFocusedElement = document.activeElement;

  modalTitle.textContent = store.name;
  modalCity.textContent = store.city;
  modalDescription.textContent = store.description;
  modalImage.src = store.image;
  modalImage.alt = `Foto de ${store.name}`;
  modalMapLink.href = store.mapUrl;

  modal.classList.add("is-visible");
  modalOverlay.classList.add("is-visible");
  modal.setAttribute("aria-hidden", "false");
  modalOverlay.setAttribute("aria-hidden", "false");

  modalCloseBtn.focus();
}

function closeStoreModal() {
  modal.classList.remove("is-visible");
  modalOverlay.classList.remove("is-visible");
  modal.setAttribute("aria-hidden", "true");
  modalOverlay.setAttribute("aria-hidden", "true");

  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

modalOverlay.addEventListener("click", closeStoreModal);
modalCloseBtn.addEventListener("click", closeStoreModal);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && modal.classList.contains("is-visible")) {
    closeStoreModal();
  }
});

// =========================
// TRIGGERS CARDS
// =========================

document.querySelectorAll(".store-card__cta[data-store-id]").forEach((btn) => {
  btn.addEventListener("click", (event) => {
    const storeId = event.currentTarget.getAttribute("data-store-id");
    if (storeId) openStoreModal(storeId);
  });
});

// =========================
// NAVBAR RESPONSIVE
// =========================

if (navbarToggle && navbarMenu) {
  navbarToggle.addEventListener("click", () => {
    const isOpen = navbarMenu.classList.toggle("is-open");
    navbarToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });

  navbarMenu.addEventListener("click", (event) => {
    const target = event.target;
    if (target.matches(".navbar__link")) {
      navbarMenu.classList.remove("is-open");
      navbarToggle.setAttribute("aria-expanded", "false");
    }
  });
}

// =========================
// INICIALIZACIÓN
// =========================

document.addEventListener("DOMContentLoaded", () => {
  initEarthScene();
});
