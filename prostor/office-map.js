/* Load the city map once it enters the reading surface. */
(() => {
  let library;
  function loadLibrary() {
    return (library ||= new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "vendor/leaflet/leaflet.css";
      document.head.append(css);
      const script = document.createElement("script");
      script.src = "vendor/leaflet/leaflet.js";
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    }));
  }
  const observer = new IntersectionObserver(
    async (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const container = entry.target;
        observer.unobserve(container);
        try {
          await loadLibrary();
          const map = L.map(container, {
            scrollWheelZoom: false,
            attributionControl: false,
          }).setView([59.984467, 30.257532], 16);
          L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution:
              '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
          }).addTo(map);
          L.control.attribution({ prefix: false }).addTo(map);
          L.marker([59.984467, 30.257532], {
            title: "ПРОСТОР · Липовая аллея, 9",
            icon: L.divIcon({
              className: "prostor-pin",
              html: '<img src="assets/brand-mark.svg" alt="ПРОСТОР">',
              iconSize: [44, 44],
              iconAnchor: [22, 44],
            }),
          }).addTo(map);
          new ResizeObserver(() => map.invalidateSize({ pan: false })).observe(
            container,
          );
        } catch {
          container.innerHTML =
            '<a href="https://www.openstreetmap.org/?mlat=59.984467&mlon=30.257532#map=16/59.984467/30.257532" target="_blank" rel="noopener">Липовая аллея, 9 · Посмотреть расположение ↗</a>';
        }
      }
    },
    { rootMargin: "200px" },
  );
  document
    .querySelectorAll("[data-office-map]")
    .forEach((el) => observer.observe(el));
})();
