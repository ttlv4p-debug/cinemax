const API_URL = "https://cinemax-api.ttlv4p.workers.dev";

const grid = document.querySelector("#movie-grid");
const search = document.querySelector("#search");
const genre = document.querySelector("#genre");
const sort = document.querySelector("#sort");
const count = document.querySelector("#result-count");
const empty = document.querySelector("#empty");
const moviePage = document.querySelector("#movie-page");

let catalogMovies = [];
let searchResults = null;
let searchTimer = null;
let searchRequestId = 0;
let isSearching = false;
let searchError = "";

const GENRES = {
  action: "Боевик",
  adventure: "Приключения",
  animation: "Анимация",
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

  if (mod10 === 1 && mod100 !== 11) return `${n} фильм`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${n} фильма`;
  }
  return `${n} фильмов`;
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

function getPoster(movie) {
  let value = movie.images?.poster;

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

function normalizeMovie(item) {
  const movie = item.movie || item;
  const genres = (movie.genres || []).map(g => GENRES[g] || g);

  return {
    id: movie.ids?.trakt || movie.ids?.slug || movie.title,
    title: movie.title || "Без названия",
    originalTitle: movie.original_title || movie.title || "",
    year: Number(movie.year) || 0,
    rating: Number(movie.rating) || 0,
    genres,
    description: movie.overview || "Описание фильма пока отсутствует.",
    poster: getPoster(movie),
    watchers: item.watchers || 0
  };
}

function card(movie) {
  const poster = movie.poster
    ? `<img src="${escapeHTML(movie.poster)}" alt="Постер фильма ${escapeHTML(movie.title)}" loading="lazy" onerror="this.style.display='none'">`
    : "";

  return `
    <article class="movie-card" data-id="${escapeHTML(movie.id)}"
      tabindex="0" role="button"
      aria-label="Подробнее: ${escapeHTML(movie.title)}">
      <div class="poster" style="--poster:linear-gradient(145deg,#34343a,#17171b)">
        ${poster}
        <span class="poster-year">${movie.year || "—"}</span>
        <span class="rating">★ ${movie.rating.toFixed(1)}</span>
        <span class="poster-label">${escapeHTML(movie.title)}</span>
      </div>
      <div class="card-info">
        <div class="card-title">${escapeHTML(movie.title)}</div>
        <div class="card-meta">${movie.year || "Год неизвестен"}</div>
        <div class="card-genres">
          ${movie.genres.slice(0, 2).map(g =>
            `<span class="tag">${escapeHTML(g)}</span>`
          ).join("")}
        </div>
      </div>
    </article>
  `;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const selectedGenre = genre.value;
  const mode = document.querySelector("#search-mode").value;

  const sourceMovies = searchResults !== null
    ? searchResults
    : catalogMovies;

  let filtered = sourceMovies.filter(movie => {
    const titleMatch = searchResults !== null || !query ||
      movie.title.toLowerCase().includes(query) ||
      movie.originalTitle.toLowerCase().includes(query);

    const genreMatch =
      !selectedGenre || movie.genres.includes(selectedGenre);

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
    filtered.sort((a, b) => a.title.localeCompare(b.title, "ru"));
  } else {
    filtered.sort((a, b) => b.rating - a.rating);
  }

  grid.innerHTML = filtered.map(card).join("");

  count.textContent = isSearching
    ? "Ищем фильмы…"
    : plural(filtered.length);

  empty.hidden = filtered.length !== 0 || isSearching;

  const movieCount = document.querySelector("#movie-count");
  if (movieCount) movieCount.textContent = catalogMovies.length;
}

function scheduleMovieSearch() {
  clearTimeout(searchTimer);

  const query = search.value.trim();
  const mode = document.querySelector("#search-mode").value;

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
      const url = new URL(`${API_URL}/api/search/movie`);
      url.searchParams.set("query", query);
      url.searchParams.set("limit", "30");

      const response = await fetch(url);
      if (!response.ok) throw new Error(`Ошибка API: ${response.status}`);

      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Неверный формат ответа");
      if (requestId !== searchRequestId) return;

      searchResults = data.map(normalizeMovie).filter(movie => movie.title);
    } catch (error) {
      if (requestId !== searchRequestId) return;

      console.error("Ошибка поиска CINEMAX:", error);
      searchResults = [];
      searchError = "Не удалось выполнить поиск. Попробуйте ещё раз.";
    }

    if (requestId !== searchRequestId) return;

    isSearching = false;
    render();
  }, 400);
}

/* ------------------------------
   СТРАНИЦА ФИЛЬМА
------------------------------ */

function showCatalog() {
  document.body.classList.remove("movie-view");
  moviePage.hidden = true;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showMoviePage(movie) {
  if (!movie) return;

  document.body.classList.add("movie-view");
  moviePage.hidden = false;

  const backdrop = document.querySelector("#page-backdrop");
  backdrop.style.backgroundImage = movie.poster
    ? `linear-gradient(90deg,#090a0d 0%,#090a0dcc 45%,#090a0d55 100%), url("${movie.poster}")`
    : "radial-gradient(circle at 70% 40%,#76552c55,transparent 50%),linear-gradient(120deg,#17171b,#090a0d)";

  document.querySelector("#page-title").textContent = movie.title;
  document.querySelector("#page-meta").textContent =
    `${movie.year || "Год неизвестен"}  ·  ★ ${movie.rating.toFixed(1)}  ·  Trakt`;

  document.querySelector("#page-description").textContent =
    movie.description;

  document.querySelector("#page-description-bottom").textContent =
    movie.description;

  document.querySelector("#page-original-title").textContent =
    movie.originalTitle || movie.title;

  document.querySelector("#page-year").textContent =
    movie.year || "Неизвестен";

  document.querySelector("#page-rating").textContent =
    movie.rating ? `★ ${movie.rating.toFixed(1)} / 10` : "Нет оценки";

  document.querySelector("#page-facts-genres").textContent =
    movie.genres.length ? movie.genres.join(", ") : "Не указаны";

  document.querySelector("#page-genres").innerHTML =
    movie.genres.map(g => `<span class="tag">${escapeHTML(g)}</span>`).join("");

  window.scrollTo({ top: 0, behavior: "instant" });
  document.title = `${movie.title} — CINEMAX`;
}

function openMovie(id) {
  const movie = [...catalogMovies, ...(searchResults || [])]
    .find(m => String(m.id) === String(id));

  if (!movie) return;

  const url = new URL(window.location.href);
  url.searchParams.set("movie", movie.id);
  url.searchParams.set("title", movie.title);

  history.pushState({ movieId: movie.id }, "", url);
  showMoviePage(movie);
}

async function findMovieFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const movieId = params.get("movie");

  if (!movieId) {
    showCatalog();
    document.title = "CINEMAX — открой своё кино";
    return;
  }

  let movie = [...catalogMovies].find(
    item => String(item.id) === String(movieId)
  );

  if (!movie) {
    const title = params.get("title");

    if (title) {
      try {
        const url = new URL(`${API_URL}/api/search/movie`);
        url.searchParams.set("query", title);
        url.searchParams.set("limit", "30");

        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data)) {
            movie = data.map(normalizeMovie).find(
              item => String(item.id) === String(movieId)
            );
          }
        }
      } catch (error) {
        console.error("Не удалось восстановить страницу фильма:", error);
      }
    }
  }

  if (movie) {
    showMoviePage(movie);
  } else {
    showCatalog();
    count.textContent = "Фильм не найден";
    empty.textContent =
      "Не удалось восстановить эту страницу. Найдите фильм через каталог.";
    empty.hidden = false;
    document.title = "CINEMAX — открой своё кино";
  }
}

async function loadMovies() {
  count.textContent = "Загружаем фильмы…";
  empty.hidden = true;

  try {
    const response = await fetch(
      `${API_URL}/api/movies/trending?limit=30`
    );

    if (!response.ok) throw new Error(`Ошибка API: ${response.status}`);

    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Неожиданный формат ответа API");

    catalogMovies = data.map(normalizeMovie).filter(movie => movie.title);

    if (!catalogMovies.length) throw new Error("Каталог пока пуст");

    const note = document.querySelector(".demo-note");
    if (note) {
      note.textContent =
        "Каталог CINEMAX использует данные Trakt. Рейтинги и доступность фильмов могут меняться.";
    }

    const quickbarLabel = document.querySelector(
      ".quickbar div:first-child span"
    );

    if (quickbarLabel) {
      quickbarLabel.textContent = "ФИЛЬМОВ В КАТАЛОГЕ";
    }

    render();
    await findMovieFromUrl();
  } catch (error) {
    console.error("CINEMAX:", error);

    count.textContent = "Не удалось загрузить каталог";
    empty.textContent =
      "Не удалось получить фильмы. Проверьте соединение и попробуйте обновить страницу.";
    empty.hidden = false;
  }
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

grid.addEventListener("click", event => {
  const movieCard = event.target.closest(".movie-card");
  if (movieCard) openMovie(movieCard.dataset.id);
});

grid.addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const movieCard = event.target.closest(".movie-card");
  if (movieCard) {
    event.preventDefault();
    openMovie(movieCard.dataset.id);
  }
});

document.querySelector("#movie-back").addEventListener("click", () => {
  const url = new URL(window.location.href);
  url.searchParams.delete("movie");
  url.searchParams.delete("title");

  history.pushState({}, "", url);
  showCatalog();
});

document.querySelector("#scroll-to-player").addEventListener("click", () => {
  document.querySelector("#player-section").scrollIntoView({
    behavior: "smooth"
  });
});

window.addEventListener("popstate", () => {
  findMovieFromUrl();
});

document.querySelectorAll("[data-preset]").forEach(link => {
  link.addEventListener("click", () => {
    genre.value = link.dataset.preset;
    search.value = "";
    document.querySelector("#search-mode").value = "all";
    render();
  });
});

loadMovies();
document.querySelectorAll('.brand').forEach(brand => {
  brand.addEventListener('click', (event) => {
    event.preventDefault();

    history.pushState({}, '', '/');

    if (typeof showCatalog === 'function') {
      showCatalog();
    }

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
});
