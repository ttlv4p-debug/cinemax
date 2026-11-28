
const API_URL = "https://cinemax-api.ttlv4p.workers.dev";

const grid = document.querySelector("#movie-grid");
const search = document.querySelector("#search");
const genre = document.querySelector("#genre");
const sort = document.querySelector("#sort");
const count = document.querySelector("#result-count");
const empty = document.querySelector("#empty");
const dialog = document.querySelector("#movie-dialog");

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

  const genres = (movie.genres || []).map(
    g => GENRES[g] || g
  );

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
    <article class="movie-card" data-id="${escapeHTML(movie.id)}" tabindex="0" role="button" aria-label="Подробнее: ${escapeHTML(movie.title)}">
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
  if (movieCount) {
    movieCount.textContent = catalogMovies.length;
  }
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

      if (!response.ok) {
        throw new Error(`Ошибка API: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Неверный формат ответа");
      }

      if (requestId !== searchRequestId) return;

      searchResults = data
        .map(normalizeMovie)
        .filter(movie => movie.title);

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
function openMovie(id) {
 const movie = [...catalogMovies, ...(searchResults || [])]
  .find(m => String(m.id) === String(id));
  if (!movie) return;

  const art = document.querySelector("#dialog-art");
  const artWord = document.querySelector("#dialog-art-word");

  art.style.backgroundImage = movie.poster
    ? `url("${movie.poster}")`
    : "";

  art.style.backgroundSize = "cover";
  art.style.backgroundPosition = "center";

  artWord.textContent = movie.poster ? "" : movie.title;

  document.querySelector("#dialog-meta").textContent =
    `${movie.year || "Год неизвестен"} · ★ ${movie.rating.toFixed(1)}`;

  document.querySelector("#dialog-title").textContent = movie.title;
  document.querySelector("#dialog-description").textContent =
    movie.description;

  document.querySelector("#dialog-director").textContent =
    "Пока нет данных";

  document.querySelector("#dialog-cast").textContent =
    "Пока нет данных";

  document.querySelector("#dialog-tags").innerHTML =
    movie.genres.map(g =>
      `<span class="tag">${escapeHTML(g)}</span>`
    ).join("");

  document.querySelector("#where-to-watch").href =
    "https://www.justwatch.com/us/search?q=" +
    encodeURIComponent(movie.title);

  dialog.showModal();
}

async function loadMovies() {
  count.textContent = "Загружаем фильмы…";
  empty.hidden = true;

  try {
    const response = await fetch(
      `${API_URL}/api/movies/trending?limit=30`
    );

    if (!response.ok) {
      throw new Error(`Ошибка API: ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Неожиданный формат ответа API");
    }

    catalogMovies = data
      .map(normalizeMovie)
      .filter(movie => movie.title);

    if (!catalogMovies.length) {
      throw new Error("Каталог пока пуст");
    }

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
  } catch (error) {
    console.error("CINEMAX:", error);

    count.textContent = "Не удалось загрузить каталог";
    empty.textContent =
      "Не удалось получить фильмы. Проверьте соединение и попробуйте обновить страницу.";
    empty.hidden = false;
  }
}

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

document.querySelector("#dialog-close").addEventListener("click", () => {
  dialog.close();
});

dialog.addEventListener("click", event => {
  if (event.target === dialog) dialog.close();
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
