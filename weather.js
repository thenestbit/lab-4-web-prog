const cities = [
  ["Москва", 55.76, 37.62],
  ["Санкт-Петербург", 59.94, 30.31],
  ["Казань", 55.79, 49.12],
  ["Екатеринбург", 56.84, 60.61],
  ["Новосибирск", 55.03, 82.92],
  ["Нижний Новгород", 56.33, 44.00],
  ["Самара", 53.20, 50.15],
  ["Омск", 54.99, 73.37],
  ["Томск", 56.49, 84.95],
  ["Пермь", 58.01, 56.25],
  ["Сочи", 43.59, 39.72],
  ["Владивосток", 43.12, 131.89]
];

const form = document.querySelector("#city-form");
const input = document.querySelector("#city");
const error = document.querySelector("#city-error");
const select = document.querySelector("#places");
const statusText = document.querySelector("#status");
const table = document.querySelector("table");
const forecasts = new Map();
let places = [];
let selected = 0;
let request = 0;

for (const [name] of cities) {
  document.querySelector("#cities").append(new Option(name, name));
}

function save() {
  try {
    localStorage.setItem("weather-places", JSON.stringify({ places, selected }));
  } catch {
    // Без доступа к хранилищу список действует до закрытия страницы.
  }
}

function render() {
  const data = forecasts.get(places[selected]);
  table.hidden = true;
  if (!data) {
    statusText.textContent = "Загружается прогноз…";
    return;
  }
  if (data.error) {
    statusText.textContent = "Не удалось загрузить прогноз. Нажмите «Обновить», чтобы попробовать ещё раз.";
    return;
  }
  const body = table.tBodies[0];
  body.replaceChildren();
  data.time.forEach((date, i) => {
    const row = body.insertRow();
    row.insertCell().textContent = date.split("-").reverse().join(".");
    row.insertCell().textContent = data.temperature_2m_min[i] ?? "—";
    row.insertCell().textContent = data.temperature_2m_max[i] ?? "—";
  });
  statusText.textContent = "";
  table.hidden = false;
}

async function load(place, version) {
  const params = new URLSearchParams({
    latitude: place[1], longitude: place[2], timezone: "auto",
    daily: "temperature_2m_min,temperature_2m_max", forecast_days: 3
  });
  let result;
  try {
    const response = await fetch("https://api.open-meteo.com/v1/forecast?" + params, { cache: "no-store" });
    if (!response.ok) throw new Error();
    result = (await response.json()).daily;
    if (result.time.length !== 3 || result.temperature_2m_min.length !== 3 ||
        result.temperature_2m_max.length !== 3) throw new Error();
  } catch {
    result = { error: true };
  }
  if (version !== request) return;
  forecasts.set(place, result);
  if (place === places[selected]) render();
}

function refresh() {
  request++;
  forecasts.clear();
  render();
  for (const place of places) load(place, request);
}

function showPlaces() {
  select.replaceChildren();
  places.forEach(([name], i) => select.add(new Option(name, i)));
  select.selectedIndex = selected;
  document.querySelector("#forecast").hidden = false;
  form.hidden = false;
}

function add(place) {
  selected = places.push(place) - 1;
  save();
  showPlaces();
  render();
  load(place, request);
}

form.addEventListener("submit", event => {
  event.preventDefault();
  const place = cities.find(([name]) => name.toLowerCase() === input.value.trim().toLowerCase());
  if (!place || places.some(([name]) => name === place[0])) {
    error.textContent = place ? "Этот город уже добавлен." : "Выберите город из списка.";
    return;
  }
  error.textContent = "";
  input.value = "";
  add(place);
});
input.oninput = () => { error.textContent = ""; };
select.onchange = () => {
  selected = select.selectedIndex;
  save();
  render();
};
document.querySelector("#refresh").onclick = refresh;

function manualEntry() {
  statusText.textContent = "Выберите город, чтобы посмотреть погоду.";
  form.hidden = false;
}

try {
  const saved = JSON.parse(localStorage.getItem("weather-places"));
  if (Array.isArray(saved?.places) && saved.places.every(p => Array.isArray(p) &&
      typeof p[0] === "string" && Number.isFinite(p[1]) && Number.isFinite(p[2]))) {
    places = saved.places;
    selected = Number.isInteger(saved.selected) && places[saved.selected] ? saved.selected : 0;
  }
} catch {
  // При повреждённых данных запрашиваем местоположение заново.
}
if (places.length) {
  showPlaces();
  refresh();
} else if (navigator.geolocation) {
  statusText.textContent = "Определяется местоположение…";
  navigator.geolocation.getCurrentPosition(
    pos => add(["Текущее местоположение", pos.coords.latitude, pos.coords.longitude]),
    manualEntry, { timeout: 10000 }
  );
} else {
  manualEntry();
}
