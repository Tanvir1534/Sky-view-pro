// SkyView Pro - script.js
// Uses Open-Meteo: geocoding + forecast (no API key)

const searchBtn = document.getElementById('searchBtn');
const cityInput = document.getElementById('cityInput');

searchBtn.addEventListener('click', () => {
  const q = cityInput.value.trim();
  if (!q) return alert('Please enter a city name.');
  getWeather(q);
});

cityInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') searchBtn.click();
});

async function getWeather(city) {
  try {
    // Geocode: use Open-Meteo geocoding (no key)
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=5`);
    const geo = await geoRes.json();
    if (!geo.results || geo.results.length === 0) {
      alert('City not found.');
      return;
    }
    // pick first best result
    const place = geo.results[0];
    const lat = place.latitude;
    const lon = place.longitude;
    const displayName = (place.name + (place.country ? ', ' + place.country : ''));

    // Fetch weather: include hourly humidity and surface pressure; timezone=auto returns times aligned
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m,surface_pressure,temperature_2m,weathercode,windspeed_10m&timezone=auto`;
    const weatherRes = await fetch(weatherUrl);
    const weather = await weatherRes.json();

    if (!weather || (!weather.current_weather && !weather.hourly)) {
      alert('Weather data unavailable.');
      return;
    }

    // Determine index for current time (prefer current_weather.time)
    let idx = -1;
    if (weather.current_weather && weather.hourly && weather.hourly.time) {
      const curTime = weather.current_weather.time;
      idx = weather.hourly.time.indexOf(curTime);
      if (idx === -1) {
        // fallback: pick nearest time by absolute difference
        const now = new Date(weather.current_weather.time).getTime();
        let best = 0;
        let bestDiff = Infinity;
        for (let i = 0; i < weather.hourly.time.length; i++) {
          const t = new Date(weather.hourly.time[i]).getTime();
          const d = Math.abs(t - now);
          if (d < bestDiff) { bestDiff = d; best = i; }
        }
        idx = best;
      }
    }

    // extract values carefully with fallbacks
    const current = weather.current_weather || {};
    const temperature = (current.temperature !== undefined) ? current.temperature : (weather.hourly?.temperature_2m?.[idx] ?? null);
    const windspeed = (current.windspeed !== undefined) ? current.windspeed : (weather.hourly?.windspeed_10m?.[idx] ?? null);

    const humidity = weather.hourly?.relativehumidity_2m?.[idx] ?? null;
    const pressure = weather.hourly?.surface_pressure?.[idx] ?? null;
    const weathercode = (current.weathercode !== undefined) ? current.weathercode : (weather.hourly?.weathercode?.[idx] ?? null);

    updateUI(displayName, { temperature, windspeed, humidity, pressure, weathercode });

  } catch (err) {
    console.error(err);
    alert('Failed to fetch weather. Check console for details.');
  }
}

function weatherCodeToText(code) {
  const map = {
    0: "Clear",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Snow fall",
    73: "Snow fall",
    75: "Snow fall",
    80: "Rain showers",
    95: "Thunderstorm",
    99: "Thunderstorm with hail"
  };
  return map[code] ?? "Unknown";
}

function updateUI(city, data) {
  document.getElementById('cityName').innerText = city || 'City';
  document.getElementById('temperature').innerText = (data.temperature !== null && data.temperature !== undefined) ? `${Math.round(data.temperature)}°C` : '--°C';
  document.getElementById('wind').innerText = (data.windspeed !== null && data.windspeed !== undefined) ? `${data.windspeed} km/h` : '-- km/h';
  document.getElementById('humidity').innerText = (data.humidity !== null && data.humidity !== undefined) ? `${data.humidity}%` : '--%';
  document.getElementById('pressure').innerText = (data.pressure !== null && data.pressure !== undefined) ? `${Math.round(data.pressure)} hPa` : '-- hPa';

  const code = data.weathercode;
  document.getElementById('conditionText').innerText = weatherCodeToText(code);

  // create an icon glyph from weather code (CSS-only, no external images)
  const iconEl = document.getElementById('weatherIcon');
  iconEl.innerHTML = ''; // clear
  iconEl.style.background = ''; // reset

  // simple CSS emoji-ish icon fallback for good look; no images used
  const emojiMap = {
    clear: '☀️',
    partly: '⛅',
    cloud: '☁️',
    rain: '🌧️',
    snow: '❄️',
    thunder: '⛈️',
    fog: '🌫️',
    unknown: '❓'
  };
  let type = 'unknown';
  if (code === 0) type = 'clear';
  else if (code === 1 || code === 2) type = 'partly';
  else if (code === 3 || (code>=45 && code<=48)) type = 'cloud';
  else if ((code>=51 && code<=67) || (code>=80 && code<=82)) type = 'rain';
  else if ((code>=71 && code<=77)) type = 'snow';
  else if (code>=95) type = 'thunder';

  iconEl.textContent = emojiMap[type];
}
