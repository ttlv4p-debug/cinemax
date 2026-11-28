
const API_URL = "https://cinemax-api.ttlv4p.workers.dev";

// Элементы каталога
const grid = document.querySelector("#movie-grid");
const search = document.querySelector("#search");
const genre = document.querySelector("#genre");
const sort = document.querySelector("#sort");
const count = document.querySelector("#result-count");
const empty = document.querySelector("#empty");
const moviePage = document.querySelector("#movie-page");

let catalogMovies = [];
let catalogShows = [];
let searchResults = null;
let currentCatalogType = "movie";

let searchTimer = null;
let searchRequestId = 0;
let isSearching = false;
let searchError = "";
let featuredMedia = null;

const GENRES = {
  action: "Боевик",
  adventure: "Приключения",
  animation: "Анимация",
  anime: "Аниме",
  comedy: "Комедия",
  crime: "Криминал",
  documentary: "Документальный",
  drama: "Драма",
  family: "Семейный",
  fantasy: "Фэнтези",
  history: "История",
  horror: "Ужасы",
  music: "Музыка",
  mystery: "Детектив",
  romance: "Мелодрама",
  "science-fiction": "Фантастика",
  thriller: "Триллер",
  war: "Военный",
  western: "Вестерн"
};

function plural(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;

  if (mod10 === 1 && mod100 !== 11) return `${n} произведение`;

  if (mod10 >= 2 && mod10 <= 4 &&
      (mod100 < 12 || mod100 > 14)) {
    return `${n} произведения`;
  }

  return `${n} произведений`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getPoster(media) {
  let value = media.images?.poster;

  if (Array.isArray(value)) value = value[0];

  if (!value || typeof value !== "string") return "";

  if (!value.startsWith("http")) {
    value = "https://" + value.replace(/^\/+/, "");
  }

  try {
    const url = new URL(value);

    if (url.protocol !== "https:") return "";

    return url.href;
  } catch {
    return "";
  }
}

// Единый формат для фильмов и сериалов
function normalizeMedia(item, type) {
  const media = item.movie || item.show || item;

  const genres = (media.genres || []).map(
    value => GENRES[value] || value
  );

  return {
    id: media.ids?.trakt || media.ids?.slug || media.title,
    type,
    title: media.title || "Без названия",
    originalTitle:
      media.original_title || media.title || "",
    year: Number(media.year) || 0,
    rating: Number(media.rating) || 0,
    genres,
    description:
      media.overview || "Описание пока отсутствует.",
    poster: getPoster(media),
    country: media.country || "",
    watchers: item.watchers || 0
  };
}

function getAllMedia() {
  return [...catalogMovies, ...catalogShows];
}

// Карточка произведения
function card(media) {
  const poster = media.poster
    ? `<img src="${escapeHTML(media.poster)}"
        alt="Постер ${escapeHTML(media.title)}"
        loading="lazy"
        onerror="this.style.display='none'">`
    : "";

  const typeLabel =
    media.type === "show" ? "Сериал" : "Фильм";

  return `
    <article class="movie-card"
      data-id="${escapeHTML(media.id)}"
      data-type="${media.type}"
      tabindex="0"
      role="button"
      aria-label="Подробнее: ${escapeHTML(media.title)}">

      <div class="poster"
        style="--poster:linear-gradient(145deg,#34343a,#17171b)">

        ${poster}

        <span class="poster-year">
          ${media.year || "—"}
        </span>

        <span class="rating">
          ★ ${media.rating.toFixed(1)}
        </span>

        <span class="poster-label">
          ${escapeHTML(media.title)}
        </span>
      </div>

      <div class="card-info">
        <div class="card-title">
          ${escapeHTML(media.title)}
        </div>

        <div class="card-meta">
          ${media.year || "Год неизвестен"} · ${typeLabel}
        </div>

        <div class="card-genres">
          ${media.genres.slice(0, 2).map(g =>
            `<span class="tag">${escapeHTML(g)}</span>`
          ).join("")}
        </div>
      </div>
    </article>
  `;
}

// Горизонтальные киноленты
function renderRail(elementId, items) {
  const element = document.getElementById(elementId);

  if (!element) return;

  if (!items.length) {
    element.innerHTML =
      '<p class="rail-loading">Пока нет доступных произведений.</p>';
    return;
  }

  element.innerHTML = items.map(card).join("");
}

function getCartoons() {
  return catalogMovies.filter(media =>
    media.genres.includes("Анимация") &&
    !isAnime(media)
  );
}

function isAnime(media) {
  return (
    media.genres.includes("Аниме") ||
    (
      media.genres.includes("Анимация") &&
      ["jp", "jpn"].includes(media.country.toLowerCase())
    )
  );
}

function getAnime() {
  return catalogMovies.filter(isAnime);
}

// Баннер главной страницы
function updateFeatured() {
  const title = document.querySelector("#featured-title");
  const description =
    document.querySelector("#featured-description");
  const banner = document.querySelector("#featured-banner");
  const button = document.querySelector("#featured-open");

  if (!title || !description || !banner || !button) return;

  featuredMedia = catalogMovies.find(
    media => media.poster
  ) || catalogMovies[0] || null;

  if (!featuredMedia) return;

  title.textContent = featuredMedia.title;
  description.textContent = featuredMedia.description;

  if (featuredMedia.poster) {
    banner.style.backgroundImage =
      `linear-gradient(90deg,#101116 0%,#101116df 45%,#10111655 100%),url("${featuredMedia.poster}")`;
  }

  button.onclick = () => {
    openMedia(featuredMedia.id, featuredMedia.type);
  };
}

// Фильтрация каталога
function getCurrentSource() {
  if (currentCatalogType === "show") {
    return catalogShows;
  }

  if (currentCatalogType === "cartoon") {
    return getCartoons();
  }

  if (currentCatalogType === "anime") {
    return getAnime();
  }

  return catalogMovies;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedGenre = genre.value;

  const mode =
    document.querySelector("#search-mode").value;

  const sourceMovies = searchResults !== null
    ? searchResults
    : getCurrentSource();

  let filtered = sourceMovies.filter(media => {
    const titleMatch =
      searchResults !== null ||
      !query ||
      media.title.toLowerCase().includes(query) ||
      media.originalTitle.toLowerCase().includes(query);

    const genreMatch =
      !selectedGenre ||
      media.genres.includes(selectedGenre);

    return titleMatch && genreMatch;
  });

  if (mode !== "all" && query) {
    filtered = [];

    empty.textContent =
      "Поиск по режиссёрам и актёрам подключим следующим этапом.";
  } else if (searchError) {
    empty.textContent = searchError;
  } else {
    empty.textContent =
      "Ничего не найдено. Попробуйте изменить запрос или фильтр.";
  }

  if (sort.value === "year") {
    filtered.sort((a, b) => b.year - a.year);
  } else if (sort.value === "oldest") {
    filtered.sort((a, b) => a.year - b.year);
  } else if (sort.value === "title") {
    filtered.sort((a, b) =>
      a.title.localeCompare(b.title, "ru")
    );
  } else {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  grid.innerHTML = filtered.map(card).join("");

  count.textContent = isSearching
    ? "Ищем..."
    : plural(filtered.length);

  empty.hidden = filtered.length !== 0 || isSearching;

  const movieCount = document.querySelector("#movie-count");

  if (movieCount) {
    movieCount.textContent =
      catalogMovies.length + catalogShows.length;
  }
}

// Переключение каталога
function setCatalogCategory(type) {
  currentCatalogType = type;

  search.value = "";
  genre.value = "";
  searchResults = null;
  searchError = "";

  searchRequestId++;
  clearTimeout(searchTimer);

  isSearching = false;

  const titles = {
    movie: "Фильмы",
    show: "Сериалы",
    cartoon: "Мультфильмы",
    anime: "Аниме"
  };

  const title = document.querySelector("#catalog-title");

  if (title) {
    title.textContent = titles[type] || "Каталог";
  }

  const searchInput = document.querySelector("#search");

  if (searchInput) {
    searchInput.placeholder =
      type === "show"
        ? "Найти сериал..."
        : "Найти фильм...";
  }

  render();

  document.querySelector("#catalog").scrollIntoView({
    behavior: "smooth"
  });
}

// Поиск через API
function scheduleMovieSearch() {
  clearTimeout(searchTimer);

  const query = search.value.trim();

  const mode =
    document.querySelector("#search-mode").value;

  if (mode !== "all" || query.length < 2) {
    searchRequestId++;
    searchResults = null;
    isSearching = false;
    searchError = "";
    render();
    return;
  }

  const requestId = ++searchRequestId;

  searchResults = null;
  isSearching = true;
  searchError = "";

  render();

  searchTimer = setTimeout(async () => {
    try {
      const searchType =
        currentCatalogType === "show" ? "show" : "movie";

      const url = new URL(
        `${API_URL}/api/search/${searchType}`
      );

      url.searchParams.set("query", query);
      url.searchParams.set("limit", "30");

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`Ошибка API: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Неверный формат ответа");
      }

      if (requestId !== searchRequestId) return;

      searchResults = data.map(item =>
        normalizeMedia(item, searchType)
      ).filter(media => media.title);

    } catch (error) {
      if (requestId !== searchRequestId) return;

      console.error("Ошибка поиска CINEMAX:", error);

      searchResults = [];
      searchError =
        "Не удалось выполнить поиск. Попробуйте ещё раз.";
    }

    if (requestId !== searchRequestId) return;

    isSearching = false;
    render();
  }, 400);
}

/* ------------------------------
   СТРАНИЦА ФИЛЬМА И СЕРИАЛА
------------------------------ */

function showCatalog() {
  document.body.classList.remove("movie-view");
  moviePage.hidden = true;

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  document.title = "CINEMAX — открой своё кино";
}

function showMediaPage(media) {
  if (!media) return;

  document.body.classList.add("movie-view");
  moviePage.hidden = false;

  const isShow = media.type === "show";

  const brand = document.querySelector(".movie-page-brand");
  const playerHeading =
    document.querySelector(".player-heading h2");
  const playerEyebrow =
    document.querySelector(".player-heading .eyebrow");

  if (brand) {
    brand.textContent = isShow
      ? "CINEMAX / SERIES"
      : "CINEMAX / FILM";
  }

  if (playerHeading) {
    playerHeading.innerHTML = isShow
      ? "Смотреть <em>сериал.</em>"
      : "Смотреть <em>фильм.</em>";
  }

  if (playerEyebrow) {
    playerEyebrow.textContent = isShow
      ? "CINEMAX SERIES PLAYER"
      : "CINEMAX PLAYER";
  }

  const backdrop = document.querySelector("#page-backdrop");

  backdrop.style.backgroundImage = media.poster
    ? `linear-gradient(90deg,#090a0d 0%,#090a0dcc 45%,#090a0d55 100%),url("${media.poster}")`
    : "radial-gradient(circle at 70% 40%,#76552c55,transparent 50%),linear-gradient(120deg,#17171b,#090a0d)";

  document.querySelector("#page-title").textContent =
    media.title;

  document.querySelector("#page-meta").textContent =
    `${media.year || "Год неизвестен"} · ★ ${media.rating.toFixed(1)} · Trakt`;

  document.querySelector("#page-description").textContent =
    media.description;

  document.querySelector("#page-description-bottom").textContent =
    media.description;

  document.querySelector("#page-original-title").textContent =
    media.originalTitle || media.title;

  document.querySelector("#page-year").textContent =
    media.year || "Неизвестен";

  document.querySelector("#page-rating").textContent =
    media.rating ? `★ ${media.rating.toFixed(1)} / 10` : "Нет оценки";

  document.querySelector("#page-facts-genres").textContent =
    media.genres.length
      ? media.genres.join(", ")
      : "Не указаны";

  document.querySelector("#page-genres").innerHTML =
    media.genres.map(g =>
      `<span class="tag">${escapeHTML(g)}</span>`
    ).join("");

  window.scrollTo({
    top: 0,
    behavior: "instant"
  });

  document.title = `${media.title} — CINEMAX`;
}

function openMedia(id, type = "movie") {
  const media = getAllMedia().find(
    item =>
      String(item.id) === String(id) &&
      item.type === type
  ) || (searchResults || []).find(
    item =>
      String(item.id) === String(id) &&
      item.type === type
  );

  if (!media) return;

  const url = new URL(window.location.href);

  url.searchParams.delete("movie");
  url.searchParams.delete("show");
  url.searchParams.delete("title");

  url.searchParams.set(
    type === "show" ? "show" : "movie",
    media.id
  );

  url.searchParams.set("title", media.title);

  history.pushState(
    { mediaId: media.id, mediaType: type },
    "",
    url
  );

  showMediaPage(media);
}

// Восстановление страницы по адресу
async function findMediaFromUrl() {
  const params = new URLSearchParams(
    window.location.search
  );

  const movieId = params.get("movie");
  const showId = params.get("show");

  const mediaId = movieId || showId;
  const type = showId ? "show" : "movie";

  if (!mediaId) {
    showCatalog();
    return;
  }

  let media = getAllMedia().find(
    item =>
      String(item.id) === String(mediaId) &&
      item.type === type
  );

  if (!media) {
    const title = params.get("title");

    if (title) {
      try {
        const url = new URL(
          `${API_URL}/api/search/${type}`
        );

        url.searchParams.set("query", title);
        url.searchParams.set("limit", "30");

        const response = await fetch(url);

        if (response.ok) {
          const data = await response.json();

          if (Array.isArray(data)) {
            media = data.map(item =>
              normalizeMedia(item, type)
            ).find(
              item => String(item.id) === String(mediaId)
            );
          }
        }
      } catch (error) {
        console.error(
          "Не удалось восстановить страницу:",
          error
        );
      }
    }
  }

  if (media) {
    showMediaPage(media);
  } else {
    showCatalog();

    count.textContent = "Произведение не найдено";

    empty.textContent =
      "Не удалось восстановить страницу. Найдите произведение через каталог.";

    empty.hidden = false;
  }
}

// Загрузка фильмов и сериалов
async function fetchCatalog(path, type) {
  const response = await fetch(
    `${API_URL}${path}?limit=50`
  );

  if (!response.ok) {
    throw new Error(`Ошибка API: ${response.status}`);
  }

  const data = await response.json();

  if (!Array.isArray(data)) {
    throw new Error("Неверный формат каталога");
  }

  return data.map(item =>
    normalizeMedia(item, type)
  ).filter(media => media.title);
}

async function loadCatalog() {
  count.textContent = "Загружаем CINEMAX...";
  empty.hidden = true;

  const results = await Promise.allSettled([
    fetchCatalog("/api/movies/trending", "movie"),
    fetchCatalog("/api/shows/trending", "show")
  ]);

  if (results[0].status === "fulfilled") {
    catalogMovies = results[0].value;
  } else {
    console.error("Ошибка загрузки фильмов:", results[0].reason);
  }

  if (results[1].status === "fulfilled") {
    catalogShows = results[1].value;
  } else {
    console.error("Ошибка загрузки сериалов:", results[1].reason);
  }

  if (!catalogMovies.length && !catalogShows.length) {
    count.textContent = "Не удалось загрузить каталог";
    empty.textContent =
      "Проверьте соединение и попробуйте обновить страницу.";
    empty.hidden = false;
    return;
  }

  renderRail("rail-movies", catalogMovies);
  renderRail("rail-shows", catalogShows);
  renderRail("rail-cartoons", getCartoons());
  renderRail("rail-anime", getAnime());

  updateFeatured();
  render();

  const note = document.querySelector(".demo-note");

  if (note) {
    note.textContent =
      "CINEMAX использует метаданные Trakt. Рейтинги, постеры и доступность произведений могут меняться.";
  }

  const quickbarLabel = document.querySelector(
    ".quickbar div:first-child span"
  );

  if (quickbarLabel) {
    quickbarLabel.textContent =
      "ФИЛЬМОВ И СЕРИАЛОВ В КАТАЛОГЕ";
  }

  await findMediaFromUrl();
}

/* ------------------------------
   СОБЫТИЯ
------------------------------ */

search.addEventListener("input", scheduleMovieSearch);
genre.addEventListener("change", render);
sort.addEventListener("change", render);

document.querySelector("#search-mode").addEventListener(
  "change",
  scheduleMovieSearch
);

document.querySelector("#reset").addEventListener("click", () => {
  search.value = "";
  genre.value = "";
  sort.value = "rating";

  document.querySelector("#search-mode").value = "all";

  searchResults = null;
  searchError = "";

  render();
});

// Открытие карточек в основном каталоге и лентах
document.addEventListener("click", event => {
  const mediaCard = event.target.closest(".movie-card");

  if (!mediaCard) return;

  openMedia(
    mediaCard.dataset.id,
    mediaCard.dataset.type || "movie"
  );
});

document.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const mediaCard = event.target.closest(".movie-card");

  if (!mediaCard) return;

  event.preventDefault();

  openMedia(
    mediaCard.dataset.id,
    mediaCard.dataset.type || "movie"
  );
});

// Назад из страницы фильма
document.querySelector("#movie-back").addEventListener(
  "click",
  () => {
    const url = new URL(window.location.href);

    url.searchParams.delete("movie");
    url.searchParams.delete("show");
    url.searchParams.delete("title");

    history.pushState({}, "", url);

    showCatalog();
  }
);

// Кнопка перехода к плееру
document.querySelector("#scroll-to-player").addEventListener(
  "click",
  () => {
    document.querySelector("#player-section").scrollIntoView({
      behavior: "smooth"
    });
  }
);

// История браузера
window.addEventListener("popstate", () => {
  findMediaFromUrl();
});

// Подборки
document.querySelectorAll("[data-preset]").forEach(link => {
  link.addEventListener("click", () => {
    setCatalogCategory("movie");
    genre.value = link.dataset.preset;
    render();
  });
});

// Переход из лент к полному каталогу
document.querySelectorAll("[data-open-category]").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    setCatalogCategory(link.dataset.openCategory);
  });
});


/* ------------------------------
   ПОЛНОЦЕННАЯ НАВИГАЦИЯ CINEMAX
------------------------------ */

document.querySelectorAll(".category-link").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();

    const category = link.dataset.category;

    // Активная кнопка
    document.querySelectorAll(".category-link").forEach(item => {
      item.classList.remove("active");
    });

    link.classList.add("active");

    // Закрываем страницу фильма, если она открыта
    if (!moviePage.hidden) {
      const url = new URL(window.location.href);
      url.search = "";
      url.hash = "";
      history.pushState({}, "", url);
      showCatalog();
    }

    // Главная страница
    if (category === "all") {
      document.body.classList.remove("catalog-mode");

      currentCatalogType = "movie";
      search.value = "";
      genre.value = "";
      searchResults = null;
      searchError = "";

      searchRequestId++;
      clearTimeout(searchTimer);
      isSearching = false;

      render();

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

      return;
    }

    // Отдельный каталог выбранной категории
    document.body.classList.add("catalog-mode");

    setCatalogCategory(category);
  });
});

// Логотип возвращает на главную
document.querySelectorAll(".brand").forEach(brand => {
  brand.addEventListener("click", event => {
    event.preventDefault();

    searchRequestId++;
    clearTimeout(searchTimer);

    const url = new URL(window.location.href);

    url.search = "";
    url.hash = "";

    history.pushState({}, "", url);

    showCatalog();
  });
});

// Запуск CINEMAX
loadCatalog();
