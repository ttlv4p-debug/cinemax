// Демо-кредиты каталога; будут заменены данными разрешённого API.
const CREDITS = {
 1: {director:"Кристофер Нолан",cast:"Мэттью Макконахи, Энн Хэтэуэй, Джессика Честейн"},
 2: {director:"Кристофер Нолан",cast:"Леонардо ДиКаприо, Джозеф Гордон-Левитт, Эллиот Пейдж"},
 3: {director:"Фрэнк Дарабонт",cast:"Тим Роббинс, Морган Фриман, Боб Гантон"},
 4: {director:"Мартин Скорсезе",cast:"Леонардо ДиКаприо, Марк Руффало, Бен Кингсли"},
 5: {director:"Ридли Скотт",cast:"Рассел Кроу, Хоакин Феникс, Конни Нильсен"},
 6: {director:"Лана и Лилли Вачовски",cast:"Киану Ривз, Лоренс Фишбёрн, Кэрри-Энн Мосс"},
 7: {director:"Фрэнк Дарабонт",cast:"Том Хэнкс, Майкл Кларк Дункан, Дэвид Морс"},
 8: {director:"Кристофер Нолан",cast:"Хью Джекман, Кристиан Бэйл, Скарлетт Йоханссон"},
 9: {director:"Джордж Миллер",cast:"Том Харди, Шарлиз Терон, Николас Холт"},
 10: {director:"Дэвид Финчер",cast:"Брэд Питт, Морган Фриман, Гвинет Пэлтроу"},
 11: {director:"Питер Джексон",cast:"Элайджа Вуд, Иэн Маккеллен, Вигго Мортенсен"},
 12: {director:"Дэмьен Шазелл",cast:"Майлз Теллер, Дж. К. Симмонс, Мелисса Бенойст"},
 13: {director:"Дени Вильнёв",cast:"Тимоти Шаламе, Ребекка Фергюсон, Оскар Айзек"},
 14: {director:"Пон Джун-хо",cast:"Сон Кан-хо, Ли Сон-гюн, Чо Ё-джон"},
 15: {director:"Дени Вильнёв",cast:"Райан Гослинг, Харрисон Форд, Ана де Армас"},
 16: {director:"Тодд Филлипс",cast:"Хоакин Феникс, Роберт Де Ниро, Зази Битц"},
 17: {director:"Квентин Тарантино",cast:"Леонардо ДиКаприо, Брэд Питт, Марго Робби"},
 18: {director:"Эндрю Стэнтон",cast:"Бен Бёртт, Элисса Найт, Джефф Гарлин"},
 19: {director:"Кристофер Нолан",cast:"Кристиан Бэйл, Хит Леджер, Аарон Экхарт"},
 20: {director:"Дэмьен Шазелл",cast:"Райан Гослинг, Эмма Стоун, Джон Ледженд"},
 21: {director:"Дени Вильнёв",cast:"Эми Адамс, Джереми Реннер, Форест Уитакер"},
 22: {director:"Не указано",cast:"Актёрский состав уточняется"},
 23: {director:"Роджер Аллерс, Роб Минкофф",cast:"Мэттью Бродерик, Джеймс Эрл Джонс, Джереми Айронс"},
 24: {director:"Стивен Содерберг",cast:"Джордж Клуни, Брэд Питт, Мэтт Деймон"}
};
const grid=document.querySelector("#movie-grid"),search=document.querySelector("#search"),genre=document.querySelector("#genre"),sort=document.querySelector("#sort"),count=document.querySelector("#result-count"),empty=document.querySelector("#empty"),dialog=document.querySelector("#movie-dialog");
const plural=n=>`${n} ${n===1?"фильм":(n>=2&&n<=4?"фильма":"фильмов")}`;
function card(m){return `<article class="movie-card" tabindex="0" role="button" aria-label="Подробнее: ${m.title}" data-id="${m.id}"><div class="poster" style="--poster:${m.color}"><span class="poster-year">${m.year}</span><span class="rating">★ ${m.rating.toFixed(1)}</span><div class="poster-label">${m.title}</div></div><div class="card-info"><div class="card-title">${m.title}</div><div class="card-meta">${m.year} · ${m.genres.join(" / ")}</div><div class="card-genres">${m.genres.slice(0,2).map(g=>`<span class="tag">${g}</span>`).join("")}</div></div></article>`}
function render(){let q=search.value.trim().toLocaleLowerCase("ru"),g=genre.value,mode=document.querySelector("#search-mode").value;let list=MOVIES.filter(m=>{const c=CREDITS[m.id]||{director:"",cast:""};const hay=mode==="director"?c.director:mode==="actor"?c.cast:mode==="people"?c.director+" "+c.cast:m.title+" "+m.description+" "+m.keywords+" "+m.genres.join(" ")+" "+c.director+" "+c.cast;return (!g||m.genres.includes(g))&&(!q||hay.toLocaleLowerCase("ru").includes(q));});if(sort.value==="year")list.sort((a,b)=>b.year-a.year);if(sort.value==="oldest")list.sort((a,b)=>a.year-b.year);if(sort.value==="title")list.sort((a,b)=>a.title.localeCompare(b.title,"ru"));if(sort.value==="rating")list.sort((a,b)=>b.rating-a.rating);grid.innerHTML=list.map(card).join("");count.textContent=plural(list.length);empty.hidden=list.length>0;document.querySelector("#movie-count").textContent=MOVIES.length}
function openMovie(id){const m=MOVIES.find(x=>x.id===Number(id));if(!m)return;document.querySelector("#dialog-art").style.setProperty("--poster",m.color);document.querySelector("#dialog-art-word").textContent=m.title;document.querySelector("#dialog-meta").textContent=`${m.year} · ★ ${m.rating.toFixed(1)} · ${m.genres.join(" / ")}`;document.querySelector("#dialog-title").textContent=m.title;document.querySelector("#dialog-description").textContent=m.description;const credit=CREDITS[m.id]||{director:"Уточняется",cast:"Уточняется"};document.querySelector("#dialog-director").textContent=credit.director;document.querySelector("#dialog-cast").textContent=credit.cast;document.querySelector("#dialog-tags").innerHTML=m.genres.map(g=>`<span class="tag">${g}</span>`).join("");document.querySelector("#where-to-watch").href="https://www.justwatch.com/ru/search?q="+encodeURIComponent(m.title);dialog.showModal()}
grid.addEventListener("click",e=>{const c=e.target.closest(".movie-card");if(c)openMovie(c.dataset.id)});grid.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.classList.contains("movie-card")){e.preventDefault();openMovie(e.target.dataset.id)}});search.addEventListener("input",render);document.querySelector("#search-mode").addEventListener("change",render);genre.addEventListener("change",render);sort.addEventListener("change",render);document.querySelector("#reset").addEventListener("click",()=>{search.value="";document.querySelector("#search-mode").value="all";genre.value="";sort.value="rating";render()});document.querySelector("#dialog-close").addEventListener("click",()=>dialog.close());dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});document.querySelectorAll("[data-preset]").forEach(a=>a.addEventListener("click",()=>{genre.value=a.dataset.preset;render()}));render();
