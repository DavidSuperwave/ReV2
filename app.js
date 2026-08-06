const ROOT = document.body.dataset.root || ".";
const PAGE = document.body.dataset.page || "home";
const INVENTORY_MODE = document.body.dataset.inventory || "";
const NEW_INVENTORY_URL = `${ROOT}/data/nuevos.json`;
const USED_INVENTORY_URL = `${ROOT}/data/seminuevos.json`;
const DEALERSHIPS_URL = `${ROOT}/data/dealerships.json`;
const NEW_IMAGE_DIR = `${ROOT}/assets/vehicles/`;
const FALLBACK_IMAGE = `${NEW_IMAGE_DIR}vehicle-image-coming-soon.svg`;
const PAGE_SIZE = PAGE === "home" ? 6 : 12;
const SEO_ORIGIN = "https://gbautomotriz.mx";
const SEO_DEFAULT_IMAGE = `${SEO_ORIGIN}/assets/branding/dealership-hero.png`;
const GENERAL_WHATSAPP_NUMBER = "526444152100";
const LOCATION_MAP_BOUNDS = {
  north: 30.4,
  south: 19.2,
  west: -112.8,
  east: -102,
  insetX: 6,
  insetY: 5,
};
const LOCATION_LABEL_SIDES = {
  "los-mochis": "left",
  "los-cabos": "left",
  guadalajara: "left",
};

const state = {
  all: [],
  filtered: [],
  visible: PAGE_SIZE,
};

const elements = {
  activeFilters: document.querySelector("#active-filters"),
  clear: document.querySelector("#clear-filters"),
  empty: document.querySelector("#empty-state"),
  emptyClear: document.querySelector("#empty-clear"),
  filters: document.querySelector("#filters"),
  grid: document.querySelector("#vehicle-grid"),
  loadMore: document.querySelector("#load-more"),
  loading: document.querySelector("#loading-state"),
  results: document.querySelector("#results-count"),
  search: document.querySelector("#search"),
};

function route(path) {
  return `${ROOT}/${path}`;
}

function canonicalUrl(query = "") {
  let pathname = window.location.pathname
    .replace(/\/index\.html$/, "/")
    .replace(/\.html$/, "");
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  const canonical = new URL(pathname || "/", SEO_ORIGIN);
  canonical.search = query;
  return canonical.href;
}

function publicAssetUrl(value) {
  const normalized = String(value || "")
    .replace(/^\.\//, "")
    .replace(/^\//, "");
  return new URL(normalized, `${SEO_ORIGIN}/`).href;
}

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement("meta");
    document.head.append(element);
  }
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
}

function setCanonicalLink(href) {
  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = href;
}

function setStructuredData(id, data) {
  let script = document.head.querySelector(`#${id}`);
  if (!script) {
    script = document.createElement("script");
    script.id = id;
    script.type = "application/ld+json";
    document.head.append(script);
  }
  script.textContent = JSON.stringify(data);
}

function applySeo({
  title = document.title,
  description = document.querySelector('meta[name="description"]')?.content || "",
  canonical = canonicalUrl(),
  image = SEO_DEFAULT_IMAGE,
  type = "website",
} = {}) {
  document.title = title;
  setCanonicalLink(canonical);
  setMeta('meta[name="description"]', { name: "description", content: description });
  setMeta('meta[name="robots"]', {
    name: "robots",
    content: "index, follow, max-image-preview:large",
  });
  setMeta('meta[property="og:locale"]', { property: "og:locale", content: "es_MX" });
  setMeta('meta[property="og:type"]', { property: "og:type", content: type });
  setMeta('meta[property="og:site_name"]', {
    property: "og:site_name",
    content: "GB Automotriz",
  });
  setMeta('meta[property="og:title"]', { property: "og:title", content: title });
  setMeta('meta[property="og:description"]', {
    property: "og:description",
    content: description,
  });
  setMeta('meta[property="og:url"]', { property: "og:url", content: canonical });
  setMeta('meta[property="og:image"]', { property: "og:image", content: image });
  setMeta('meta[name="twitter:card"]', {
    name: "twitter:card",
    content: "summary_large_image",
  });
  setMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title });
  setMeta('meta[name="twitter:description"]', {
    name: "twitter:description",
    content: description,
  });
  setMeta('meta[name="twitter:image"]', { name: "twitter:image", content: image });
}

function applyVehicleSeo(vehicle, make, model, color) {
  const title = `${vehicle.year} ${make} ${model} | GB Automotriz`;
  const description = `${vehicle.condition} ${vehicle.year} ${make} ${model} en ${color}. Consulta disponibilidad, precio y ubicaciones en GB Automotriz.`;
  const query = new URLSearchParams({ id: vehicle.id }).toString();
  const canonical = canonicalUrl(query);
  const image = publicAssetUrl(vehicle.image || FALLBACK_IMAGE);
  const schema = {
    "@context": "https://schema.org",
    "@type": "Vehicle",
    name: `${vehicle.year} ${make} ${model}`,
    url: canonical,
    image,
    vehicleModelDate: String(vehicle.year),
    vehicleConfiguration: model,
    color,
    brand: {
      "@type": "Brand",
      name: make,
    },
    seller: {
      "@type": "AutoDealer",
      name: "GB Automotriz",
      url: SEO_ORIGIN,
      telephone: "+52 644 415 2100",
    },
  };
  const amount = priceAmount(vehicle.price);
  if (amount !== null) {
    schema.offers = {
      "@type": "Offer",
      price: amount,
      priceCurrency: "MXN",
      availability: "https://schema.org/InStock",
      url: canonical,
    };
  }
  if (vehicle.condition === "Seminuevo" && Number.isFinite(Number(vehicle.kilometers))) {
    schema.mileageFromOdometer = {
      "@type": "QuantitativeValue",
      value: Number(vehicle.kilometers),
      unitCode: "KMT",
    };
  }
  applySeo({ title, description, canonical, image, type: "product" });
  setStructuredData("vehicle-structured-data", schema);
}

function vehicleDetailUrl(vehicle) {
  return route(`vehiculo.html?id=${encodeURIComponent(vehicle.id)}`);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLocaleLowerCase("es-MX");
}

function titleCase(value) {
  return String(value ?? "")
    .toLocaleLowerCase("es-MX")
    .replace(/(^|[\s/-])(\p{L})/gu, (_, separator, letter) => `${separator}${letter.toUpperCase()}`);
}

function displayModel(make, model) {
  const makeLabel = titleCase(make);
  const modelLabel = titleCase(model);
  if (normalize(modelLabel).startsWith(`${normalize(makeLabel)} `)) {
    return modelLabel.slice(makeLabel.length).trim();
  }
  return modelLabel;
}

function cityLabel(value) {
  const labels = {
    culiacan: "Culiacán",
    guadalajara: "Guadalajara",
    hermosillo: "Hermosillo",
    "los-cabos": "Los Cabos",
    "los-mochis": "Los Mochis",
    mazatlan: "Mazatlán",
    obregon: "Ciudad Obregón",
  };
  return labels[value] || titleCase(value);
}

function cityCoordinates(locations) {
  const points = locations
    .map((location) => ({ lat: Number(location.lat), lng: Number(location.lng) }))
    .filter(({ lat, lng }) => Number.isFinite(lat) && Number.isFinite(lng));
  if (!points.length) return null;
  return points.reduce(
    (average, point) => ({
      lat: average.lat + point.lat / points.length,
      lng: average.lng + point.lng / points.length,
    }),
    { lat: 0, lng: 0 },
  );
}

function projectLocationCoordinates({ lat, lng }) {
  const { north, south, west, east, insetX, insetY } = LOCATION_MAP_BOUNDS;
  const horizontalRange = 100 - insetX * 2;
  const verticalRange = 100 - insetY * 2;
  const left = insetX + ((lng - west) / (east - west)) * horizontalRange;
  const top = insetY + ((north - lat) / (north - south)) * verticalRange;
  return {
    left: Math.min(100 - insetX, Math.max(insetX, left)),
    top: Math.min(100 - insetY, Math.max(insetY, top)),
  };
}

function isUnavailable(record) {
  const status = normalize(
    [
      record.availability,
      record.status,
      record.inventory_status,
      record.estado,
      record["Imagen principal candidata"],
    ].join(" "),
  );
  return /sold|vendid|perdid|regresad/.test(status);
}

function classifyBodyType(make, model) {
  const value = normalize(`${make} ${model}`);
  if (/fastback|fiat pulse/.test(value)) return "suv";
  if (/rifter/.test(value)) return "family";
  if (
    /f-?150|f-?350|f-?450|f-?550|ranger|lobo|maverick|tremor|pick ?up|p22|bt-?50|b50 sg|landtrek|ram 700|ram 1200|ram 1500|ram 4000|chasis cabina|jeep jt|gladiator/.test(
      value,
    )
  ) {
    return "pickup";
  }
  if (
    /transit|minivan|uvan|captain|cargo|furgon|manager|partner|expert|promaster|van cc|chasis/.test(
      value,
    )
  ) {
    return "commercial";
  }
  if (/m2h|m3h|hatch/.test(value)) return "hatchback";
  if (/attitude|m2s|m3s|mazda 2|sedan/.test(value)) return "sedan";
  if (/mustang|mx-?5|mx5|mxr/.test(value)) return "coupe";
  return "suv";
}

function bodyTypeLabel(value) {
  const labels = {
    commercial: "Comercial",
    coupe: "Deportivo",
    family: "Familiar / MPV",
    hatchback: "Hatchback",
    pickup: "Pickup",
    sedan: "Sedán",
    suv: "SUV",
  };
  return labels[value] || titleCase(value);
}

async function loadNewVehicles() {
  const response = await fetch(NEW_INVENTORY_URL);
  if (!response.ok) throw new Error(`No se pudo cargar Nuevos (${response.status})`);
  const records = await response.json();
  return records
    .filter(
      (record) =>
        !isUnavailable(record) &&
        record.imageStatus === "confirmed" &&
        Boolean(record.image),
    )
    .map((record) => ({
      ...record,
      image: route(record.image),
    }));
}

async function loadUsedVehicles() {
  const response = await fetch(USED_INVENTORY_URL);
  if (!response.ok) throw new Error(`No se pudo cargar Seminuevos (${response.status})`);
  const records = await response.json();
  return records
    .filter(
      (record) =>
        !isUnavailable(record) &&
        record.imageStatus === "confirmed" &&
        Boolean(record.image),
    );
}

function featuredVehicles(records) {
  const confirmed = records.filter((vehicle) => vehicle.imageStatus === "confirmed");
  const byMake = new Map();
  confirmed.forEach((vehicle) => {
    if (!byMake.has(vehicle.make)) byMake.set(vehicle.make, vehicle);
  });
  const preferredMakes = ["FORD", "MAZDA", "JEEP", "RAM", "JETOUR", "PEUGEOT"];
  const selected = preferredMakes.map((make) => byMake.get(make)).filter(Boolean);
  for (const vehicle of confirmed) {
    if (selected.length >= 6) break;
    if (!selected.includes(vehicle)) selected.push(vehicle);
  }
  return selected.slice(0, 6);
}

function formatKilometers(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "Sin kilometraje";
  return `${Number(value).toLocaleString("es-MX")} km`;
}

function priceAmount(value) {
  const currency =
    value && typeof value === "object" ? String(value.currency || "MXN").toUpperCase() : "MXN";
  const candidate =
    value && typeof value === "object" ? value.amount ?? value.value ?? value.price : value;
  if (candidate === null || candidate === undefined || candidate === "") return null;
  if (currency !== "MXN" || /\bUSD\b/i.test(String(candidate))) return null;
  if (typeof candidate === "number") {
    return Number.isFinite(candidate) && candidate > 0 ? candidate : null;
  }

  const compact = String(candidate)
    .replace(/\bMXN\b/gi, "")
    .replace(/\$/g, "")
    .replace(/\s/g, "")
    .trim();
  if (!compact) return null;

  let numeric = compact;
  if (numeric.includes(",") && numeric.includes(".")) {
    numeric = numeric.replaceAll(",", "");
  } else if (/^\d{1,3}(,\d{3})+$/.test(numeric)) {
    numeric = numeric.replaceAll(",", "");
  } else if (/^\d{1,3}(\.\d{3})+$/.test(numeric)) {
    numeric = numeric.replaceAll(".", "");
  } else {
    numeric = numeric.replace(",", ".");
  }

  const amount = Number(numeric);
  return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function vehiclePriceLabel(vehicle) {
  if (vehicle.condition !== "Nuevo") return "Consultar precio";
  const amount = priceAmount(vehicle.price);
  if (amount === null) return "Consultar precio";
  return `${new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount)} MXN`;
}

function locationEntryLabel(entry) {
  if (entry === null || entry === undefined) return "";
  if (typeof entry === "object") {
    const name = entry.label || entry.name || entry.branch || entry.agency || entry.location;
    const city = entry.city || entry.citySlug;
    if (name && city) {
      const cityName = cityLabel(String(city));
      const normalizedName = normalize(name);
      return normalizedName.includes(normalize(cityName)) || normalizedName.includes(normalize(city))
        ? String(name).trim()
        : `${String(name).trim()} · ${cityName}`;
    }
    return name ? String(name).trim() : city ? cityLabel(String(city)) : "";
  }

  const value = String(entry).trim();
  if (!value) return "";
  const citySlug = normalize(value).replace(/\s+/g, "-");
  const knownCities = new Set([
    "culiacan",
    "guadalajara",
    "hermosillo",
    "los-cabos",
    "los-mochis",
    "mazatlan",
    "obregon",
    "sinaloa",
  ]);
  return knownCities.has(citySlug) ? cityLabel(citySlug) : titleCase(value);
}

function newVehicleLocations(vehicle) {
  if (vehicle.condition !== "Nuevo") return [];
  const rawLocations = Array.isArray(vehicle.locations)
    ? vehicle.locations
    : typeof vehicle.locations === "string"
      ? vehicle.locations.split(/\s*(?:,|;|\||\n)\s*/)
      : [];
  const entries = rawLocations.length ? rawLocations : vehicle.city ? [vehicle.city] : [];
  const seen = new Set();
  return entries
    .map(locationEntryLabel)
    .filter((label) => {
      const key = normalize(label);
      if (!key || /^(unknown|desconocid[oa]?|sin especificar|n\/a)$/.test(key) || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

function locationPinIcon() {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s6-5.2 6-12a6 6 0 1 0-12 0c0 6.8 6 12 6 12Z"/><circle cx="12" cy="9" r="2"/></svg>';
}

function vehicleCardLocationsMarkup(vehicle) {
  const locations = newVehicleLocations(vehicle);
  if (locations.length) {
    return `
      <div class="vehicle-card__locations" aria-label="Ubicaciones disponibles">
        <p class="vehicle-card__locations-label">${locationPinIcon()}<span>Disponible en</span></p>
        <ul>
          ${locations.map((location) => `<li>${escapeHtml(location)}</li>`).join("")}
        </ul>
      </div>
    `;
  }
  const fallback = vehicle.city ? cityLabel(vehicle.city) : "Red GB Automotriz";
  return `
    <p class="vehicle-card__location">
      ${locationPinIcon()}
      ${escapeHtml(fallback)}
    </p>
  `;
}

function newVehicleLocationsMarkup(vehicle) {
  const locations = newVehicleLocations(vehicle);
  if (!locations.length) return "";
  return `
    <div class="vehicle-detail__availability" aria-labelledby="vehicle-availability-title">
      <p class="eyebrow">Disponibilidad por ubicación</p>
      <h2 id="vehicle-availability-title">
        ${locations.length === 1 ? "Disponible en esta ubicación" : `Disponible en ${locations.length} ubicaciones`}
      </h2>
      <ul class="vehicle-detail__locations">
        ${locations
          .map(
            (location) =>
              `<li>${locationPinIcon()}<span>${escapeHtml(location)}</span></li>`,
          )
          .join("")}
      </ul>
    </div>
  `;
}

function vehicleCard(vehicle, index) {
  const make = titleCase(vehicle.make);
  const model = displayModel(vehicle.make, vehicle.model);
  const color = titleCase(vehicle.color);
  const image = vehicle.image || FALLBACK_IMAGE;
  const detailUrl = vehicleDetailUrl(vehicle);
  const mileage =
    vehicle.condition === "Seminuevo" ? formatKilometers(vehicle.kilometers) : "";
  const price = vehiclePriceLabel(vehicle);

  return `
    <article class="vehicle-card">
      <a class="vehicle-card__media vehicle-card__media--${normalize(vehicle.condition)}" href="${detailUrl}" aria-label="Ver ${escapeHtml(`${make} ${model}`)}">
        <img
          class="${vehicle.imageStatus === "confirmed" ? "" : "is-fallback"}"
          src="${escapeHtml(image)}"
          alt="${escapeHtml(`${make} ${model}, ${color}`)}"
          loading="lazy"
          decoding="async"
        />
        <span class="vehicle-card__badge">${escapeHtml(vehicle.condition)}</span>
      </a>
      <div class="vehicle-card__body">
        <div class="vehicle-card__price-row">
          <strong class="vehicle-card__price">${escapeHtml(price)}</strong>
          ${mileage ? `<span>${escapeHtml(mileage)}</span>` : ""}
        </div>
        <h3><a href="${detailUrl}">${escapeHtml(`${vehicle.condition} ${vehicle.year} ${make} ${model}`)}</a></h3>
        <p class="vehicle-card__specs">
          <span>${escapeHtml(bodyTypeLabel(vehicle.bodyType))}</span>
          <span>${escapeHtml(color)}</span>
        </p>
        <p class="vehicle-card__dealer">${escapeHtml(vehicle.agency || "GB Automotriz")}</p>
        ${vehicleCardLocationsMarkup(vehicle)}
        <div class="vehicle-card__actions">
          <a class="button button--dark" href="${detailUrl}">Ver vehículo</a>
        </div>
      </div>
    </article>
  `;
}

function renderInventory() {
  if (!elements.grid) return;
  const visible = state.filtered.slice(0, state.visible);
  if (elements.loading) elements.loading.hidden = true;
  elements.grid.innerHTML = visible.map(vehicleCard).join("");
  if (elements.results) {
    elements.results.textContent = `${state.filtered.length.toLocaleString("es-MX")} ${
      state.filtered.length === 1 ? "vehículo disponible" : "vehículos disponibles"
    }`;
  }
  if (elements.empty) elements.empty.hidden = state.filtered.length !== 0;
  if (elements.loadMore) {
    elements.loadMore.hidden = PAGE === "home" || state.visible >= state.filtered.length;
  }
}

function uniqueSorted(values, numeric = false) {
  return [...new Set(values.filter((value) => value !== "" && value !== null && value !== undefined))].sort(
    (left, right) =>
      numeric
        ? Number(right) - Number(left)
        : String(left).localeCompare(String(right), "es-MX"),
  );
}

function populateSelect(id, values, label, formatter = titleCase) {
  const select = document.querySelector(`#${id}`);
  if (!select) return;
  select.innerHTML = `<option value="">${escapeHtml(label)}</option>${values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(formatter(value))}</option>`)
    .join("")}`;
}

function readQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const fieldMap = {
    body: "body-filter",
    city: "city-filter",
    color: "color-filter",
    km: "km-filter",
    make: "make-filter",
    model: "model-filter",
    q: "search",
    year: "year-filter",
  };
  Object.entries(fieldMap).forEach(([key, id]) => {
    const element = document.querySelector(`#${id}`);
    const value = params.get(key);
    if (element && value !== null) element.value = value;
  });
}

function updateQueryParams() {
  if (PAGE === "home") return;
  const params = new URLSearchParams();
  const fieldMap = {
    body: "body-filter",
    city: "city-filter",
    color: "color-filter",
    km: "km-filter",
    make: "make-filter",
    model: "model-filter",
    q: "search",
    year: "year-filter",
  };
  Object.entries(fieldMap).forEach(([key, id]) => {
    const element = document.querySelector(`#${id}`);
    if (element?.value) params.set(key, element.value);
  });
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
}

function updateActiveFilters() {
  if (!elements.activeFilters) return;
  const labels = [];
  elements.filters?.querySelectorAll("input, select").forEach((field) => {
    if (!field.value) return;
    const value =
      field.tagName === "SELECT"
        ? field.options[field.selectedIndex]?.textContent
        : `“${field.value.trim()}”`;
    if (value) labels.push(value);
  });
  elements.activeFilters.innerHTML = labels
    .map((label) => `<span class="filter-chip">${escapeHtml(label)}</span>`)
    .join("");
}

function kilometerMatches(vehicle, range) {
  if (!range || vehicle.kilometers === null) return true;
  const value = Number(vehicle.kilometers);
  if (range === "0-30000") return value <= 30000;
  if (range === "30001-60000") return value >= 30001 && value <= 60000;
  if (range === "60001-100000") return value >= 60001 && value <= 100000;
  if (range === "100001+") return value >= 100001;
  return true;
}

function applyFilters() {
  if (!elements.filters) return;
  const query = normalize(document.querySelector("#search")?.value);
  const make = document.querySelector("#make-filter")?.value || "";
  const model = document.querySelector("#model-filter")?.value || "";
  const year = document.querySelector("#year-filter")?.value || "";
  const body = document.querySelector("#body-filter")?.value || "";
  const color = document.querySelector("#color-filter")?.value || "";
  const city = document.querySelector("#city-filter")?.value || "";
  const km = document.querySelector("#km-filter")?.value || "";

  state.filtered = state.all.filter((vehicle) => {
    const searchable = normalize(
      `${vehicle.make} ${vehicle.model} ${vehicle.color} ${vehicle.year} ${vehicle.agency} ${vehicle.city}`,
    );
    return (
      (!query || searchable.includes(query)) &&
      (!make || vehicle.make === make) &&
      (!model || vehicle.model === model) &&
      (!year || String(vehicle.year) === year) &&
      (!body || vehicle.bodyType === body) &&
      (!color || vehicle.color === color) &&
      (!city || vehicle.city === city) &&
      kilometerMatches(vehicle, km)
    );
  });
  state.visible = PAGE_SIZE;
  updateQueryParams();
  updateActiveFilters();
  renderInventory();
}

function initializeFilters() {
  if (!elements.filters) return;
  populateSelect("make-filter", uniqueSorted(state.all.map((vehicle) => vehicle.make)), "Todas las marcas");
  populateSelect("model-filter", uniqueSorted(state.all.map((vehicle) => vehicle.model)), "Todos los modelos");
  populateSelect(
    "year-filter",
    uniqueSorted(state.all.map((vehicle) => String(vehicle.year)), true),
    "Todos los años",
    String,
  );
  populateSelect(
    "body-filter",
    uniqueSorted(state.all.map((vehicle) => vehicle.bodyType)),
    "Todos los tipos",
    bodyTypeLabel,
  );
  populateSelect("color-filter", uniqueSorted(state.all.map((vehicle) => vehicle.color)), "Todos los colores");
  populateSelect(
    "city-filter",
    uniqueSorted(state.all.map((vehicle) => vehicle.city)),
    "Todas las ubicaciones",
    cityLabel,
  );
  readQueryParams();
  applyFilters();
}

function ensureDialog() {
  if (document.querySelector("#vehicle-dialog")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `
      <dialog class="vehicle-dialog" id="vehicle-dialog">
        <button class="dialog-close" type="button" data-dialog-close aria-label="Cerrar detalle">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
        <div id="dialog-content"></div>
      </dialog>
    `,
  );
}

function openVehicle(vehicle) {
  ensureDialog();
  const dialog = document.querySelector("#vehicle-dialog");
  const content = document.querySelector("#dialog-content");
  const image = vehicle.image || FALLBACK_IMAGE;
  const make = titleCase(vehicle.make);
  const model = displayModel(vehicle.make, vehicle.model);
  const facts = [
    ["Año", vehicle.year],
    ["Condición", vehicle.condition],
    ["Tipo", bodyTypeLabel(vehicle.bodyType)],
    ["Color", titleCase(vehicle.color)],
  ];
  if (vehicle.condition === "Seminuevo") {
    facts.push(["Kilometraje", formatKilometers(vehicle.kilometers)]);
    facts.push(["Ubicación", cityLabel(vehicle.city)]);
  } else {
    const locations = newVehicleLocations(vehicle);
    if (locations.length) {
      facts.push(["Ubicaciones", locations.join(" · ")]);
    }
  }

  content.innerHTML = `
    <article class="dialog-vehicle">
      <div class="dialog-vehicle__media">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(`${make} ${model}`)}" />
      </div>
      <div class="dialog-vehicle__content">
        <p class="eyebrow">${escapeHtml(vehicle.condition)} · ${escapeHtml(make)}</p>
        <h2>${escapeHtml(model)}</h2>
        <p class="dialog-vehicle__subtitle">${escapeHtml(vehiclePriceLabel(vehicle))}</p>
        <div class="dialog-vehicle__facts">
          ${facts
            .map(
              ([label, value]) =>
                `<div class="dialog-vehicle__fact"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`,
            )
            .join("")}
        </div>
        <div class="dialog-vehicle__actions">
          <a class="button button--primary" href="${vehicleDetailUrl(vehicle)}">Ver ficha completa</a>
          <a class="text-link" href="${route(`contacto.html?vehicle=${encodeURIComponent(vehicle.id)}#consulta`)}">Solicitar información →</a>
        </div>
      </div>
    </article>
  `;
  dialog.showModal();
}

function renderShell() {
  const header = document.querySelector("#site-header");
  const footer = document.querySelector("#site-footer");
  const navItems = [
    ["home", "Inicio", "index.html"],
    ["new", "Nuevos", "nuevos.html"],
    ["used", "Seminuevos", "seminuevos.html"],
    ["dealers", "Distribuidores", "distribuidores.html"],
    ["locations", "Ubicaciones", "ubicaciones.html"],
    ["services", "Servicio", "servicios.html"],
    ["about", "Nosotros", "nosotros.html"],
  ];

  if (header) {
    header.className = `site-header ${PAGE === "brand" ? "site-header--light" : ""}`;
    header.innerHTML = `
      <div class="container site-header__inner">
        <a class="site-header__brand" href="${route("index.html")}" aria-label="GB Automotriz — inicio">
          <img class="site-header__logo" src="${route("assets/branding/gb-automotriz-logo.png")}" width="647" height="162" alt="GB Automotriz" />
        </a>
        <button class="menu-button" type="button" aria-expanded="false" aria-controls="primary-nav">
          <span class="sr-only">Abrir navegación</span>
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        <nav class="site-header__nav" id="primary-nav" aria-label="Navegación principal">
          ${navItems
            .map(
              ([key, label, path]) =>
                `<a class="site-header__link ${
                  PAGE === key || (PAGE === "brand" && key === "dealers") ? "is-active" : ""
                }" href="${route(path)}">${label}</a>`,
            )
            .join("")}
        </nav>
        <a class="button button--pill-outline site-header__cta" href="${route("contacto.html")}">Contáctanos</a>
      </div>
    `;
  }

  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="container site-footer__grid">
        <div>
          <img class="site-footer__logo" src="${route("assets/branding/gb-automotriz-logo.png")}" width="647" height="162" alt="GB Automotriz" />
          <p class="site-footer__description">Grupo líder automotriz en el noroeste de México.</p>
        </div>
        <div>
          <p class="site-footer__heading">Explora</p>
          <ul class="site-footer__list">
            <li><a href="${route("nuevos.html")}">Vehículos nuevos</a></li>
            <li><a href="${route("seminuevos.html")}">Seminuevos disponibles</a></li>
            <li><a href="${route("distribuidores.html")}">Distribuidores</a></li>
            <li><a href="${route("ubicaciones.html")}">Nuestras ubicaciones</a></li>
            <li><a href="${route("servicios.html")}">Servicios del Grupo</a></li>
          </ul>
        </div>
        <div>
          <p class="site-footer__heading">Contacto general</p>
          <ul class="site-footer__list">
            <li><a href="tel:+526444152100">+52 644 415 2100</a></li>
            <li><a href="mailto:atencion@gbautomotriz.mx">atencion@gbautomotriz.mx</a></li>
            <li>Cd. Obregón, Sonora</li>
          </ul>
        </div>
      </div>
      <div class="container site-footer__legal">©2026 GB Automotriz. Todos los derechos reservados.</div>
    `;
  }

  const menuButton = document.querySelector(".menu-button");
  const nav = document.querySelector("#primary-nav");
  menuButton?.addEventListener("click", () => {
    const expanded = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!expanded));
    nav?.classList.toggle("is-open", !expanded);
  });
}

function setActiveNavigation(key) {
  document.querySelectorAll(".site-header__link").forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === route(`${key}.html`));
  });
}

async function loadDealerships() {
  const response = await fetch(DEALERSHIPS_URL);
  if (!response.ok) throw new Error(`No se pudo cargar distribuidores (${response.status})`);
  return response.json();
}

async function renderHomeBrands(newVehicles) {
  const target = document.querySelector("#brand-pills");
  if (!target) return;
  const dealerships = await loadDealerships();
  const counts = new Map();
  newVehicles.forEach((vehicle) => counts.set(vehicle.make, (counts.get(vehicle.make) || 0) + 1));
  const brandsWithInventory = dealerships
    .map((brand) => ({
      brand,
      inventoryCount: counts.get(brand.inventoryMake) || 0,
    }))
    .filter(({ inventoryCount }) => inventoryCount > 0);
  target.innerHTML = brandsWithInventory
    .map(
      ({ brand, inventoryCount }) => `
        <article class="brand-card">
          <a class="brand-card__inventory" href="${route(`nuevos.html?make=${encodeURIComponent(brand.inventoryMake)}`)}">
            <span class="brand-card__logo" aria-hidden="true">
              <img
                src="${route(brand.logo)}"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <strong>${escapeHtml(brand.name)}</strong>
            <span>${inventoryCount.toLocaleString("es-MX")} unidades nuevas</span>
          </a>
          <a class="brand-card__dealer" href="${route(`distribuidores/${brand.slug}.html`)}">Ver distribuidores →</a>
        </article>
      `,
    )
    .join("");
}

async function renderDistributorDirectory() {
  const target = document.querySelector("#brand-directory-grid");
  if (!target) return;
  const dealerships = await loadDealerships();
  target.innerHTML = dealerships
    .map(
      (brand) => `
        <article class="directory-card">
          <a href="${route(`distribuidores/${brand.slug}.html`)}">
            <div class="directory-card__image">
              <img src="${route(brand.featuredImage)}" alt="Vehículo ${escapeHtml(brand.name)}" loading="lazy" />
            </div>
            <div class="directory-card__logo"><img src="${route(brand.logo)}" alt="${escapeHtml(brand.name)}" /></div>
            <div class="directory-card__body">
              <h2>${escapeHtml(brand.name)}</h2>
              <p>${brand.branches.length} ${brand.branches.length === 1 ? "ubicación" : "ubicaciones"}</p>
              <span>Ver distribuidores →</span>
            </div>
          </a>
        </article>
      `,
    )
    .join("");
}

function flattenLocations(dealerships) {
  return dealerships.flatMap((brand) =>
    brand.branches.map((branch, index) => ({
      ...branch,
      address:
        branch.address ||
        (branch.lat
          ? "Consulta la ruta para ver el punto exacto."
          : `${cityLabel(branch.city)}, México`),
      brand: brand.name,
      brandLogo: brand.logo,
      brandSlug: brand.slug,
      dealershipPage: `distribuidores/${brand.slug}.html`,
      id: `${brand.slug}-${branch.city}-${index + 1}`,
      image: branch.image || brand.featuredImage,
    })),
  );
}

function locationCard(location) {
  const phoneDigits = String(location.phone || "").replace(/\D/g, "");
  const headingTag = PAGE === "home" ? "h3" : "h2";
  return `
    <article class="location-card" id="${escapeHtml(location.id)}" data-location-city="${escapeHtml(location.city)}">
      <div class="location-card__media">
        <img src="${route(location.image)}" alt="${escapeHtml(location.name)}" loading="lazy" />
      </div>
      <div class="location-card__content">
        <div class="location-card__heading">
          <div>
            <p class="location-card__brand">${escapeHtml(location.brand)}</p>
            <${headingTag}>${escapeHtml(location.name)}</${headingTag}>
          </div>
          <img src="${route(location.brandLogo)}" alt="" aria-hidden="true" />
        </div>
        <p class="location-card__city">${escapeHtml(cityLabel(location.city))}</p>
        <p class="location-card__address">${escapeHtml(location.address)}</p>
        <div class="location-card__links">
          ${
            phoneDigits
              ? `<a href="tel:+52${phoneDigits}" aria-label="Llamar a ${escapeHtml(location.name)}">${escapeHtml(location.phone)}</a>`
              : ""
          }
          <a href="${escapeHtml(location.map)}" target="_blank" rel="noreferrer">Cómo llegar →</a>
          <a href="${route(location.dealershipPage)}">Ver distribuidor →</a>
        </div>
      </div>
    </article>
  `;
}

async function renderLocationsPage() {
  const list = document.querySelector("#location-list");
  const map = document.querySelector("#location-map");
  const search = document.querySelector("#location-search");
  const filters = document.querySelector("#location-filters");
  const count = document.querySelector("#location-count");
  const empty = document.querySelector("#location-empty");
  const layout = document.querySelector(".locations-layout");
  const viewToggle = document.querySelector("#location-view-toggle");
  if (!list || !map || !search || !filters) return;

  let dealerships;
  try {
    dealerships = await loadDealerships();
  } catch (error) {
    list.innerHTML =
      '<div class="locations-empty"><h2>No pudimos cargar las ubicaciones</h2><p>Recarga la página para intentar de nuevo.</p></div>';
    if (count) count.textContent = "Ubicaciones no disponibles";
    console.error(error);
    return;
  }
  const locations = flattenLocations(dealerships);
  let selectedCity = "";

  const cities = uniqueSorted(locations.map((location) => location.city));
  filters.innerHTML = [
    '<button class="location-filter is-active" type="button" data-city="" aria-pressed="true">Todas</button>',
    ...cities.map(
      (city) =>
        `<button class="location-filter" type="button" data-city="${escapeHtml(city)}" aria-pressed="false">${escapeHtml(cityLabel(city))}</button>`,
    ),
  ].join("");

  const cityGroups = new Map();
  locations.forEach((location) => {
    const key = location.city;
    if (!cityGroups.has(key)) cityGroups.set(key, []);
    cityGroups.get(key).push(location);
  });

  const mappedCityGroups = [...cityGroups.entries()]
    .map(([city, branches]) => {
      const coordinates = cityCoordinates(branches);
      return coordinates
        ? { city, branches, coordinates, position: projectLocationCoordinates(coordinates) }
        : null;
    })
    .filter(Boolean)
    .sort((first, second) => second.coordinates.lat - first.coordinates.lat);

  if (mappedCityGroups.length !== cityGroups.size) {
    console.warn("No se pudieron ubicar en el mapa algunas ciudades sin coordenadas válidas.");
  }

  map.innerHTML = `
    <div class="network-map__canvas" role="group" aria-label="Mapa de ciudades con distribuidores GB Automotriz">
      <svg
        class="network-map__geography"
        viewBox="0 0 100 100"
        width="100%"
        height="100%"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path
          class="network-map__land network-map__land--mainland"
          d="M 5 -5 C 8 8 13 18 21 27 C 28 36 37 43 46 50 C 51 55 54 60 58 64 C 65 72 75 79 87 88 C 93 93 98 98 105 103 L 105 -5 Z"
        />
        <path
          class="network-map__land network-map__land--baja"
          d="M -4 21 C 0 32 5 43 12 53 C 18 62 25 68 30 71 C 33 71 36 68 35 64 C 31 57 26 50 22 43 C 18 35 13 28 8 21 Z"
        />
        <path class="network-map__state-line" d="M 8 12 C 21 17 33 18 47 17" />
        <path class="network-map__state-line" d="M 25 34 C 38 37 50 39 64 42" />
        <path class="network-map__state-line" d="M 46 51 C 57 52 69 55 80 59" />
        <path class="network-map__state-line" d="M 58 65 C 69 67 79 72 91 80" />
        <path class="network-map__state-line" d="M 8 45 C 13 47 17 48 22 47" />
      </svg>
      <span class="network-map__region network-map__region--sonora">Sonora</span>
      <span class="network-map__region network-map__region--sinaloa">Sinaloa</span>
      <span class="network-map__region network-map__region--bcs">Baja California Sur</span>
      <span class="network-map__region network-map__region--jalisco">Jalisco</span>
      ${mappedCityGroups
        .map(({ city, branches, position }) => {
          const labelSide = LOCATION_LABEL_SIDES[city] || "right";
          return `
            <button
              class="network-map__marker network-map__marker--label-${labelSide}"
              type="button"
              data-map-city="${escapeHtml(city)}"
              style="--marker-left:${position.left.toFixed(2)}%; --marker-top:${position.top.toFixed(2)}%"
              aria-label="Mostrar ${branches.length} ${branches.length === 1 ? "ubicación" : "ubicaciones"} en ${escapeHtml(cityLabel(city))}"
              aria-pressed="false"
            >
              <span class="network-map__pin" aria-hidden="true"><b>${branches.length}</b></span>
              <strong>${escapeHtml(cityLabel(city))}</strong>
            </button>
          `;
        })
        .join("")}
      <div class="network-map__legend"><span></span> Ubicaciones GB Automotriz</div>
    </div>
  `;

  function applyLocationFilters() {
    const query = normalize(search.value);
    const visible = locations.filter((location) => {
      const searchable = normalize(
        `${location.name} ${location.brand} ${cityLabel(location.city)} ${location.address}`,
      );
      return (!selectedCity || location.city === selectedCity) && (!query || searchable.includes(query));
    });
    list.innerHTML = visible.map(locationCard).join("");
    if (count) {
      count.textContent = `${visible.length} ${visible.length === 1 ? "ubicación" : "ubicaciones"}`;
    }
    if (empty) empty.hidden = visible.length !== 0;
    list.hidden = visible.length === 0;
    filters.querySelectorAll("[data-city]").forEach((button) => {
      const active = button.dataset.city === selectedCity;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    map.querySelectorAll("[data-map-city]").forEach((button) => {
      const active = button.dataset.mapCity === selectedCity;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  search.addEventListener("input", applyLocationFilters);
  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-city]");
    if (!button) return;
    selectedCity = button.dataset.city || "";
    applyLocationFilters();
  });

  function setLocationView(showMap) {
    layout?.classList.toggle("is-map-view", showMap);
    if (viewToggle) {
      viewToggle.textContent = showMap ? "Ver lista" : "Ver en el mapa";
      viewToggle.setAttribute("aria-pressed", String(showMap));
    }
    layout?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  map.addEventListener("click", (event) => {
    const button = event.target.closest("[data-map-city]");
    if (!button) return;
    selectedCity = selectedCity === button.dataset.mapCity ? "" : button.dataset.mapCity;
    applyLocationFilters();
    if (window.matchMedia("(max-width: 1024px)").matches) {
      setLocationView(false);
      if (event.detail === 0) {
        const firstResult = list.querySelector(".location-card");
        if (firstResult) {
          firstResult.tabIndex = -1;
          firstResult.focus({ preventScroll: true });
        }
      }
    }
  });
  viewToggle?.addEventListener("click", () => {
    const showMap = !layout?.classList.contains("is-map-view");
    setLocationView(showMap);
  });

  applyLocationFilters();
}

function vehicleFacts(vehicle) {
  const facts = [
    ["Año", vehicle.year],
    ["Condición", vehicle.condition],
    ["Tipo", bodyTypeLabel(vehicle.bodyType)],
    ["Color", titleCase(vehicle.color)],
  ];
  if (vehicle.condition === "Seminuevo") {
    facts.push(["Kilometraje", formatKilometers(vehicle.kilometers)]);
    facts.push(["Ubicación", cityLabel(vehicle.city)]);
  } else {
    const locations = newVehicleLocations(vehicle);
    facts.push([
      "Disponibilidad",
      locations.length
        ? `${locations.length} ${locations.length === 1 ? "ubicación" : "ubicaciones"}`
        : "En la red GB Automotriz",
    ]);
  }
  return facts;
}

function assetUrl(value) {
  const path = String(value || "");
  if (!path) return "";
  if (/^(?:https?:|data:|blob:|\/|\.\.?\/)/.test(path)) return path;
  return route(path);
}

function usedVehicleGallery(vehicle) {
  const candidates = [
    vehicle.image,
    ...(Array.isArray(vehicle.gallery) ? vehicle.gallery : []),
  ]
    .map(assetUrl)
    .filter(Boolean);
  const unique = [...new Set(candidates)];
  return unique.length ? unique : [FALLBACK_IMAGE];
}

function usedVehicleFacts(vehicle) {
  return [
    ["Kilometraje", formatKilometers(vehicle.kilometers)],
    ["Color exterior", titleCase(vehicle.color)],
    ["Tipo de vehículo", bodyTypeLabel(vehicle.bodyType)],
    ["Año", vehicle.year],
    ["Condición", vehicle.condition],
    ["Marca", titleCase(vehicle.make)],
    vehicle.family ? ["Familia", titleCase(vehicle.family)] : null,
    ["Agencia", titleCase(vehicle.agency)],
    ["Ciudad", cityLabel(vehicle.city)],
  ].filter((fact) => fact && fact[1] !== null && fact[1] !== undefined && fact[1] !== "");
}

function findSellingLocation(dealerships, vehicle) {
  const agency = normalize(vehicle.agency);
  const brand = dealerships.find(
    (entry) =>
      agency.includes(normalize(entry.inventoryMake)) || agency.includes(normalize(entry.name)),
  );
  if (!brand) return null;
  const branchIndex = brand.branches.findIndex((entry) => entry.city === vehicle.city);
  if (branchIndex < 0) return null;
  const branch = brand.branches[branchIndex];
  return {
    ...branch,
    image: branch.image || brand.featuredImage,
    brand: brand.name,
    brandLogo: brand.logo,
    dealershipPage: `distribuidores/${brand.slug}.html`,
    id: `${brand.slug}-${branch.city}-${branchIndex + 1}`,
  };
}

function relatedVehiclesSection(related, inventoryPage) {
  if (!related.length) return "";
  return `
    <section class="vehicle-related" id="vehiculos-similares">
      <div class="section-heading">
        <div>
          <p class="section__kicker">También te puede interesar</p>
          <h2 class="section__title">Vehículos similares</h2>
        </div>
        <a class="text-link" href="${route(inventoryPage)}">Ver todo el inventario →</a>
      </div>
      <div class="vehicle-related__grid">${related.map(relatedVehicleCard).join("")}</div>
    </section>
  `;
}

function usedGalleryMarkup(vehicle, title) {
  const gallery = usedVehicleGallery(vehicle);
  const isFallback = gallery[0] === FALLBACK_IMAGE;
  return `
    <div class="used-gallery ${gallery.length === 1 ? "used-gallery--single" : ""}">
      ${
        gallery.length > 1
          ? `
            <div class="used-gallery__thumbnails" aria-label="Fotografías del vehículo">
              ${gallery
                .map(
                  (image, index) => `
                    <button
                      class="used-gallery__thumbnail ${index === 0 ? "is-active" : ""}"
                      type="button"
                      data-gallery-src="${escapeHtml(image)}"
                      data-gallery-alt="${escapeHtml(`${title}, fotografía ${index + 1}`)}"
                      aria-label="Ver fotografía ${index + 1} de ${gallery.length}"
                      aria-pressed="${index === 0 ? "true" : "false"}"
                    >
                      <img src="${escapeHtml(image)}" alt="" loading="lazy" />
                    </button>
                  `,
                )
                .join("")}
            </div>
          `
          : ""
      }
      <div class="used-gallery__main">
        <img
          class="${isFallback ? "is-fallback" : ""}"
          src="${escapeHtml(gallery[0])}"
          alt="${escapeHtml(title)}"
          data-used-gallery-main
        />
        ${
          gallery.length > 1
            ? `<span class="used-gallery__count" aria-live="polite">1 de ${gallery.length} fotos</span>`
            : ""
        }
      </div>
    </div>
  `;
}

function usedLocationMarkup(vehicle, sellingLocation) {
  if (!sellingLocation) {
    return `
      <article class="used-location-card used-location-card--compact">
        <div class="used-location-card__content">
          <p class="section__kicker">Ubicación de la unidad</p>
          <h3>${escapeHtml(titleCase(vehicle.agency))}</h3>
          <p>${escapeHtml(cityLabel(vehicle.city))}</p>
          <a class="button button--ghost" href="${route("ubicaciones.html")}">Consultar ubicaciones</a>
        </div>
      </article>
    `;
  }
  const phoneDigits = String(sellingLocation.phone || "").replace(/\D/g, "");
  return `
    <article class="used-location-card">
      <div class="used-location-card__media">
        <img
          src="${route(sellingLocation.image || "assets/branches/ford-culiacan.jpg")}"
          alt="${escapeHtml(sellingLocation.name)}"
          loading="lazy"
        />
      </div>
      <div class="used-location-card__content">
        <img
          class="used-location-card__logo"
          src="${route(sellingLocation.brandLogo)}"
          alt="${escapeHtml(sellingLocation.brand)}"
        />
        <p class="section__kicker">Ubicación de la unidad</p>
        <h3>${escapeHtml(sellingLocation.name)}</h3>
        <p>${escapeHtml(sellingLocation.address)}</p>
        <div class="used-location-card__links">
          ${
            phoneDigits
              ? `<a href="tel:+52${phoneDigits}">${escapeHtml(sellingLocation.phone)}</a>`
              : ""
          }
          <a href="${escapeHtml(sellingLocation.map)}" target="_blank" rel="noreferrer">Cómo llegar →</a>
          <a href="${route(sellingLocation.dealershipPage)}">Ver distribuidor →</a>
        </div>
      </div>
    </article>
  `;
}

function usedVehicleDetailMarkup(vehicle, related, sellingLocation) {
  const make = titleCase(vehicle.make);
  const model = displayModel(vehicle.make, vehicle.model);
  const title = `${vehicle.year} ${make} ${model}`;
  const contactUrl = route(`contacto.html?vehicle=${encodeURIComponent(vehicle.id)}#consulta`);
  const phoneDigits = String(sellingLocation?.phone || "").replace(/\D/g, "");
  const whatsappMessage = encodeURIComponent(
    `Hola, me interesa el ${title}. ¿Sigue disponible?`,
  );
  const whatsappUrl = sellingLocation?.whatsapp
    ? `${sellingLocation.whatsapp}${sellingLocation.whatsapp.includes("?") ? "&" : "?"}text=${whatsappMessage}`
    : "";
  const facts = usedVehicleFacts(vehicle);

  return `
    <nav class="detail-breadcrumbs" aria-label="Ruta de navegación">
      <a href="${route("index.html")}">Inicio</a><span>/</span>
      <a href="${route("seminuevos.html")}">Seminuevos</a><span>/</span>
      <span>${escapeHtml(make)}</span><span>/</span>
      <span aria-current="page">${escapeHtml(model)}</span>
    </nav>

    <header class="used-sales__header">
      <div>
        <p class="eyebrow">Seminuevo disponible</p>
        <h1 class="used-sales__title">
          <span class="used-sales__title-meta">
            <span class="used-sales__title-year">${escapeHtml(vehicle.year)}</span>
            <span class="used-sales__title-make">${escapeHtml(make)}</span>
          </span>
          <span class="used-sales__title-model">${escapeHtml(model)}</span>
        </h1>
        <p class="used-sales__agency">
          ${escapeHtml(titleCase(vehicle.agency))} · ${escapeHtml(cityLabel(vehicle.city))}
        </p>
      </div>
    </header>

    <section class="used-sales__hero" aria-label="Información principal del vehículo">
      ${usedGalleryMarkup(vehicle, title)}
      <aside class="used-sales__inquiry">
        <div class="used-sales__status">
          <span></span>
          Seminuevo disponible
        </div>
        <p class="used-sales__price">Consultar precio</p>
        <p class="used-sales__inquiry-copy">
          Confirma disponibilidad y agenda una visita con el equipo de la agencia.
        </p>
        <div class="used-sales__actions">
          <a class="button button--primary" href="${contactUrl}">Consultar disponibilidad</a>
          ${
            whatsappUrl
              ? `<a class="button button--whatsapp" href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noreferrer">Escribir por WhatsApp</a>`
              : ""
          }
        </div>
        <div class="used-sales__direct-links">
          ${
            phoneDigits
              ? `<a href="tel:+52${phoneDigits}">Llamar a la agencia</a>`
              : ""
          }
          <a href="#ubicacion-vehiculo">Ver ubicación</a>
        </div>
        <div class="used-sales__highlights">
          <div><span>Kilometraje</span><strong>${escapeHtml(formatKilometers(vehicle.kilometers))}</strong></div>
          <div><span>Color exterior</span><strong>${escapeHtml(titleCase(vehicle.color))}</strong></div>
          <div><span>Tipo</span><strong>${escapeHtml(bodyTypeLabel(vehicle.bodyType))}</strong></div>
        </div>
      </aside>
    </section>

    <section class="used-sales__details" id="caracteristicas" aria-labelledby="characteristics-title">
      <div class="used-sales__facts-panel">
        <p class="section__kicker">Información de la unidad</p>
        <h2 id="characteristics-title">Características</h2>
        <p class="used-sales__facts-intro">
          Datos disponibles para esta unidad en el inventario GB Automotriz.
        </p>
        <dl class="used-sales__facts">
          ${facts
            .map(
              ([label, value]) => `
                <div>
                  <dt>${escapeHtml(label)}</dt>
                  <dd>${escapeHtml(value)}</dd>
                </div>
              `,
            )
            .join("")}
        </dl>
      </div>
      <div id="ubicacion-vehiculo">${usedLocationMarkup(vehicle, sellingLocation)}</div>
    </section>

    ${relatedVehiclesSection(related, "seminuevos.html")}

    <div class="used-mobile-cta">
      <div>
        <span>${escapeHtml(`${vehicle.year} ${make}`)}</span>
        <strong>Consultar precio</strong>
      </div>
      <a class="button button--primary" href="${contactUrl}">Consultar disponibilidad</a>
    </div>
  `;
}

function initializeUsedGallery(target) {
  const mainImage = target.querySelector("[data-used-gallery-main]");
  const buttons = target.querySelectorAll("[data-gallery-src]");
  if (!mainImage || !buttons.length) return;
  target.addEventListener("click", (event) => {
    const button = event.target.closest("[data-gallery-src]");
    if (!button) return;
    mainImage.src = button.dataset.gallerySrc;
    mainImage.alt = button.dataset.galleryAlt || mainImage.alt;
    buttons.forEach((entry) => {
      const active = entry === button;
      entry.classList.toggle("is-active", active);
      entry.setAttribute("aria-pressed", String(active));
    });
    const activeIndex = [...buttons].indexOf(button) + 1;
    const count = target.querySelector(".used-gallery__count");
    if (count) count.textContent = `${activeIndex} de ${buttons.length} fotos`;
  });
}

function relatedVehicleCard(vehicle) {
  const make = titleCase(vehicle.make);
  const model = displayModel(vehicle.make, vehicle.model);
  return `
    <article class="related-vehicle">
      <a href="${vehicleDetailUrl(vehicle)}">
        <div class="related-vehicle__media">
          <img src="${escapeHtml(vehicle.image || FALLBACK_IMAGE)}" alt="${escapeHtml(`${make} ${model}`)}" loading="lazy" />
        </div>
        <div class="related-vehicle__body">
          <p>${escapeHtml(vehicle.condition)} · ${escapeHtml(vehicle.year)}</p>
          <h3>${escapeHtml(`${make} ${model}`)}</h3>
          <span>Ver vehículo →</span>
        </div>
      </a>
    </article>
  `;
}

async function loadAllVehicles() {
  const [newVehicles, usedVehicles] = await Promise.all([loadNewVehicles(), loadUsedVehicles()]);
  return [...newVehicles, ...usedVehicles];
}

async function renderVehicleDetail() {
  const target = document.querySelector("#vehicle-detail");
  if (!target) return;
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    target.innerHTML = `
      <div class="detail-empty">
        <p class="section__kicker">Explora el inventario</p>
        <h1>Selecciona un vehículo</h1>
        <p>Encuentra la unidad que buscas en nuestros inventarios de nuevos y seminuevos.</p>
        <div class="detail-empty__actions">
          <a class="button button--primary" href="${route("nuevos.html")}">Ver nuevos</a>
          <a class="button button--ghost" href="${route("seminuevos.html")}">Ver seminuevos</a>
        </div>
      </div>
    `;
    return;
  }

  try {
    const vehicles = await loadAllVehicles();
    const vehicle = vehicles.find((entry) => entry.id === id);
    if (!vehicle) {
      target.innerHTML = `
        <div class="detail-empty">
          <p class="section__kicker">Vehículo no disponible</p>
          <h1>Esta unidad ya no está publicada</h1>
          <p>Consulta el inventario actual para encontrar otras opciones.</p>
          <a class="button button--primary" href="${route("nuevos.html")}">Ver inventario</a>
        </div>
      `;
      return;
    }

    const make = titleCase(vehicle.make);
    const model = displayModel(vehicle.make, vehicle.model);
    const color = titleCase(vehicle.color);
    const inventoryPage = vehicle.condition === "Seminuevo" ? "seminuevos.html" : "nuevos.html";
    setActiveNavigation(vehicle.condition === "Seminuevo" ? "seminuevos" : "nuevos");
    applyVehicleSeo(vehicle, make, model, color);
    const related = vehicles
      .filter(
        (entry) =>
          entry.id !== vehicle.id &&
          entry.condition === vehicle.condition &&
          (entry.make === vehicle.make || entry.bodyType === vehicle.bodyType),
      )
      .slice(0, 3);

    if (vehicle.condition === "Seminuevo") {
      let sellingLocation = null;
      try {
        sellingLocation = findSellingLocation(await loadDealerships(), vehicle);
      } catch (error) {
        console.error(error);
      }
      document.body.classList.add("is-used-detail");
      target.innerHTML = usedVehicleDetailMarkup(vehicle, related, sellingLocation);
      initializeUsedGallery(target);
      return;
    }

    document.body.classList.remove("is-used-detail");
    const locations = newVehicleLocations(vehicle);
    const coreFacts = vehicleFacts(vehicle).filter(([label]) => label !== "Disponibilidad");
    target.innerHTML = `
      <nav class="detail-breadcrumbs" aria-label="Ruta de navegación">
        <a href="${route("index.html")}">Inicio</a><span>/</span>
        <a href="${route(inventoryPage)}">${escapeHtml(vehicle.condition === "Seminuevo" ? "Seminuevos" : "Nuevos")}</a><span>/</span>
        <span aria-current="page">${escapeHtml(`${make} ${model}`)}</span>
      </nav>
      <section class="vehicle-detail__grid vehicle-detail__grid--new">
        <figure class="new-vehicle-stage">
          <div class="new-vehicle-stage__canvas">
            <span class="vehicle-detail__condition">${escapeHtml(vehicle.condition)}</span>
            <img
              class="new-vehicle-stage__image ${vehicle.imageStatus === "confirmed" ? "" : "is-fallback"}"
              src="${escapeHtml(vehicle.image || FALLBACK_IMAGE)}"
              alt="${escapeHtml(`${vehicle.year} ${make} ${model}, ${color}`)}"
              fetchpriority="high"
              decoding="async"
            />
          </div>
          <figcaption class="new-vehicle-stage__caption">
            <span>Vista principal</span>
            <span>${escapeHtml(`${color} · ${bodyTypeLabel(vehicle.bodyType)}`)}</span>
          </figcaption>
        </figure>

        <aside class="vehicle-detail__content new-vehicle-summary" aria-labelledby="new-vehicle-title">
          <p class="eyebrow">${escapeHtml(`${vehicle.condition} · ${make}`)}</p>
          <h1 class="new-vehicle-summary__title" id="new-vehicle-title">
            <span class="new-vehicle-summary__title-meta">${escapeHtml(`${vehicle.year} ${make}`)}</span>
            <span class="new-vehicle-summary__title-model">${escapeHtml(model)}</span>
          </h1>
          <p class="vehicle-detail__price">${escapeHtml(vehiclePriceLabel(vehicle))}</p>
          <p class="vehicle-detail__summary">
            Consulta disponibilidad y recibe atención directa de un asesor de la red GB Automotriz.
          </p>
          <div class="new-vehicle-summary__availability">
            ${locationPinIcon()}
            <span>
              <small>Disponibilidad</small>
              <strong>
                ${
                  locations.length
                    ? `${locations.length} ${locations.length === 1 ? "ubicación" : "ubicaciones"}`
                    : "Red GB Automotriz"
                }
              </strong>
            </span>
          </div>
          <div class="vehicle-detail__actions">
            <a class="button button--primary" href="${route(`contacto.html?vehicle=${encodeURIComponent(vehicle.id)}#consulta`)}">Solicitar información</a>
            <a class="button button--ghost" href="${route("ubicaciones.html")}">Encontrar una ubicación</a>
          </div>
        </aside>

        <section class="new-vehicle-details" aria-labelledby="new-vehicle-details-title">
          <div class="new-vehicle-details__heading">
            <div>
              <p class="eyebrow">Ficha del vehículo</p>
              <h2 id="new-vehicle-details-title">Características y disponibilidad</h2>
            </div>
            <span>Información de inventario</span>
          </div>
          <dl class="vehicle-detail__facts">
            ${coreFacts
              .map(
                ([label, value]) =>
                  `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
              )
              .join("")}
          </dl>
          ${newVehicleLocationsMarkup(vehicle)}
        </section>
      </section>
      ${relatedVehiclesSection(related, inventoryPage)}
    `;
  } catch (error) {
    target.innerHTML =
      '<div class="detail-empty"><h1>No pudimos cargar esta unidad</h1><p>Recarga la página para intentar de nuevo.</p></div>';
    console.error(error);
  }
}

async function renderContactVehicleContext() {
  const target = document.querySelector("#contact-vehicle-context");
  const id = new URLSearchParams(window.location.search).get("vehicle");
  if (!target || !id) return;
  try {
    const vehicles = await loadAllVehicles();
    const vehicle = vehicles.find((entry) => entry.id === id);
    if (!vehicle) return;
    const vehicleTitle = `${vehicle.year} ${titleCase(vehicle.make)} ${displayModel(vehicle.make, vehicle.model)}`;
    target.innerHTML = `
      <div class="contact-context">
        <div>
          <p class="section__kicker">Vehículo seleccionado</p>
          <h2>${escapeHtml(vehicleTitle)}</h2>
          <p>Incluiremos esta unidad automáticamente en tu consulta.</p>
        </div>
        <a class="text-link" href="${vehicleDetailUrl(vehicle)}">Volver al vehículo →</a>
      </div>
    `;
    const selectedVehicle = document.querySelector("#contact-vehicle");
    const message = document.querySelector("#contact-message");
    if (selectedVehicle) selectedVehicle.value = vehicleTitle;
    if (message && !message.value) {
      message.value = `Me interesa el ${vehicleTitle}. Quisiera confirmar disponibilidad y recibir más información.`;
    }
  } catch (error) {
    console.error(error);
  }
}

function initializeContactForm() {
  const form = document.querySelector("#contact-form");
  const status = document.querySelector("#contact-form-status");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const phone = String(data.get("phone") || "").trim();
    const selectedVehicle = String(data.get("vehicle") || "").trim();
    const message = String(data.get("message") || "").trim();
    const lines = [
      "Hola GB Automotriz, quiero solicitar información.",
      `Nombre: ${name}`,
      `Teléfono: ${phone}`,
      selectedVehicle ? `Vehículo: ${selectedVehicle}` : "",
      message ? `Mensaje: ${message}` : "",
    ].filter(Boolean);
    const whatsappUrl = `https://wa.me/${GENERAL_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
    if (status) status.textContent = "Abriendo WhatsApp con tu consulta preparada…";
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
  });
}

function branchActions(brand, branch) {
  const seminuevosParams = new URLSearchParams();
  if (["culiacan", "los-cabos", "los-mochis", "obregon"].includes(branch.city)) {
    seminuevosParams.set("city", branch.city);
  }
  return `
    <div class="branch-actions">
      <a class="button button--whatsapp" href="${escapeHtml(branch.whatsapp)}" target="_blank" rel="noreferrer">Cotizar por WhatsApp</a>
      <a class="button button--teal-outline" href="${route(`servicios.html#${brand.slug}`)}">Servicio</a>
      <a class="button button--teal-outline" href="${route(`seminuevos.html?${seminuevosParams.toString()}`)}">Seminuevos</a>
    </div>
  `;
}

function branchDirectoryLinks(brand, branch) {
  const phoneDigits = String(branch.phone || "").replace(/\D/g, "");
  const links = [
    branch.website && ["Sitio web", branch.website],
    branch.map && ["Cómo llegar", branch.map],
    phoneDigits && [branch.phone, `tel:+52${phoneDigits}`],
    branch.facebook && ["Facebook", branch.facebook],
    branch.instagram && ["Instagram", branch.instagram],
    ["Directorio oficial de GB Automotriz", brand.sourceUrl],
    ["Ver vehículos nuevos", route(`nuevos.html?make=${encodeURIComponent(brand.inventoryMake)}`)],
  ].filter(Boolean);
  return links
    .map(
      ([label, href]) =>
        `<a href="${escapeHtml(href)}" ${
          /^https?:/.test(href) ? 'target="_blank" rel="noreferrer"' : ""
        }>${escapeHtml(label)} →</a>`,
    )
    .join("");
}

async function renderBrandPage() {
  const target = document.querySelector("#brand-page");
  if (!target) return;
  const slug = document.body.dataset.brand;
  const dealerships = await loadDealerships();
  const brand = dealerships.find((entry) => entry.slug === slug);
  if (!brand) {
    target.innerHTML = '<div class="empty-state"><h1>Distribuidor no encontrado</h1></div>';
    return;
  }
  const title = `${brand.name} | GB Automotriz`;
  const description = `Sucursales, teléfonos, rutas y contacto directo de ${brand.name} en la red GB Automotriz.`;
  applySeo({ title, description });
  target.innerHTML = `
    <section class="brand-intro container">
      <img class="brand-intro__logo" src="${route(brand.logo)}" alt="${escapeHtml(brand.name)}" />
      <p>Encuentra la sucursal ${escapeHtml(brand.name)} más cercana y comunícate directamente con su equipo.</p>
    </section>
    <div class="branch-list container">
      ${brand.branches
        .map((branch, index) => {
          const branchImage = branch.image || brand.featuredImage;
          return `
            <article class="branch-section ${index % 2 ? "branch-section--reverse" : ""}">
              <div class="branch-section__media">
                <img src="${route(branchImage)}" alt="${escapeHtml(branch.name)} en ${escapeHtml(cityLabel(branch.city))}" />
              </div>
              <div class="branch-section__content">
                <p class="eyebrow">${escapeHtml(cityLabel(branch.city))}</p>
                <h2>${escapeHtml(branch.name)}</h2>
                <div class="branch-links">
                  ${branchDirectoryLinks(brand, branch)}
                </div>
                ${branchActions(brand, branch)}
              </div>
            </article>
          `;
        })
        .join("")}
    </div>
  `;
}

async function renderServicesDirectory() {
  const strip = document.querySelector("#service-logo-strip");
  const target = document.querySelector("#services-directory");
  if (!strip && !target) return;
  const dealerships = await loadDealerships();
  if (strip) {
    strip.innerHTML = dealerships
      .map(
        (brand) =>
          `<a href="#${brand.slug}" aria-label="Ir a ${escapeHtml(brand.name)}"><img src="${route(brand.logo)}" alt="${escapeHtml(brand.name)}" /></a>`,
      )
      .join("");
  }
  if (target) {
    target.innerHTML = dealerships
      .map(
        (brand) => `
          <article class="service-brand" id="${brand.slug}">
            <div class="service-brand__visual">
              <img class="service-brand__logo" src="${route(brand.logo)}" alt="${escapeHtml(brand.name)}" />
              <img class="service-brand__image" src="${route(brand.featuredImage)}" alt="Vehículo destacado ${escapeHtml(brand.name)}" loading="lazy" />
            </div>
            <div class="service-brand__content">
              <p class="eyebrow">Servicios del Grupo</p>
              <h2>${escapeHtml(brand.name)}</h2>
              <p>Selecciona una ubicación para comunicarte con su equipo por WhatsApp.</p>
              <div class="service-brand__branches">
                ${brand.branches
                  .map(
                    (branch) =>
                      `<a class="button button--whatsapp" href="${escapeHtml(branch.whatsapp)}" target="_blank" rel="noreferrer">${escapeHtml(branch.name)}</a>`,
                  )
                  .join("")}
              </div>
              <a class="text-link" href="${route(`distribuidores/${brand.slug}.html`)}">Ver página de distribuidores →</a>
            </div>
          </article>
        `,
      )
      .join("");
  }
}

async function initializeInventory() {
  if (!elements.grid || !INVENTORY_MODE) return;
  try {
    let records;
    if (INVENTORY_MODE === "used") {
      records = await loadUsedVehicles();
    } else {
      records = await loadNewVehicles();
    }
    state.all = INVENTORY_MODE === "featured-new" ? featuredVehicles(records) : records;
    state.filtered = [...state.all];
    if (PAGE === "home") {
      renderInventory();
    } else {
      initializeFilters();
    }
    if (PAGE === "home") await renderHomeBrands(records);
  } catch (error) {
    if (elements.loading) {
      elements.loading.innerHTML =
        "<strong>No se pudo cargar el inventario.</strong><span>Recarga la página para intentar de nuevo.</span>";
    }
    console.error(error);
  }
}

applySeo();
if (PAGE === "home") {
  setStructuredData("organization-structured-data", {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    name: "GB Automotriz",
    url: SEO_ORIGIN,
    logo: `${SEO_ORIGIN}/assets/branding/gb-automotriz-logo.png`,
    image: SEO_DEFAULT_IMAGE,
    telephone: "+52 644 415 2100",
    email: "atencion@gbautomotriz.mx",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Av. Miguel Alemán y Náinari No. 300",
      addressLocality: "Ciudad Obregón",
      addressRegion: "Sonora",
      postalCode: "85000",
      addressCountry: "MX",
    },
    areaServed: ["Sonora", "Sinaloa", "Baja California Sur", "Jalisco"],
  });
}
renderShell();
initializeInventory();
renderDistributorDirectory();
renderBrandPage();
renderServicesDirectory();
renderLocationsPage();
renderVehicleDetail();
renderContactVehicleContext();
initializeContactForm();

elements.filters?.addEventListener("input", applyFilters);
elements.filters?.addEventListener("reset", () => setTimeout(applyFilters));
elements.emptyClear?.addEventListener("click", () => {
  elements.filters?.reset();
  setTimeout(applyFilters);
});
elements.loadMore?.addEventListener("click", () => {
  state.visible += PAGE_SIZE;
  renderInventory();
});
elements.grid?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-vehicle-index]");
  if (!button) return;
  const vehicle = state.filtered[Number(button.dataset.vehicleIndex)];
  if (vehicle) openVehicle(vehicle);
});
document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-dialog-close]");
  if (close) close.closest("dialog")?.close();
  const dialog = event.target.closest("dialog");
  if (dialog && event.target === dialog) dialog.close();
});
