import { useState, useEffect } from "react";

const DEFAULT_CITY = "Lagos"; // loads on start, change to any city

// Weather code -> [description, day icon, night icon]
const codes = {
  0: ["Clear sky", "☀️", "🌙"],
  1: ["Mainly clear", "🌤️", "🌙"],
  2: ["Partly cloudy", "⛅", "☁️"],
  3: ["Overcast", "☁️", "☁️"],
  45: ["Fog", "🌫️", "🌫️"],
  48: ["Freezing fog", "🌫️", "🌫️"],
  51: ["Light drizzle", "🌦️", "🌧️"],
  53: ["Drizzle", "🌦️", "🌧️"],
  55: ["Heavy drizzle", "🌧️", "🌧️"],
  61: ["Light rain", "🌧️", "🌧️"],
  63: ["Rain", "🌧️", "🌧️"],
  65: ["Heavy rain", "🌧️", "🌧️"],
  71: ["Light snow", "🌨️", "🌨️"],
  73: ["Snow", "❄️", "❄️"],
  75: ["Heavy snow", "❄️", "❄️"],
  80: ["Light showers", "🌦️", "🌧️"],
  81: ["Showers", "🌧️", "🌧️"],
  82: ["Heavy showers", "⛈️", "⛈️"],
  95: ["Thunderstorm", "⛈️", "⛈️"],
  96: ["Thunderstorm with hail", "⛈️", "⛈️"],
  99: ["Severe thunderstorm", "⛈️", "⛈️"],
};

const describe = (code) => (codes[code] || ["Unknown"])[0];
const icon = (code, isDay = 1) => {
  const c = codes[code] || ["", "🌡️", "🌡️"];
  return isDay ? c[1] : c[2];
};

// Picks the background theme
const getTheme = (code, isDay) => {
  if (code >= 95) return "storm";
  if ([71, 73, 75].includes(code)) return "snow";
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "rain";
  if (!isDay) return "night";
  if ([2, 3, 45, 48].includes(code)) return "cloudy";
  return "clear";
};

const App = () => {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchWeather = async (name) => {
    setLoading(true);
    setError("");

    try {
      // 1. City name -> coordinates
      const geoRes = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`
      );
      if (!geoRes.ok) throw new Error("Could not find that city.");

      const geoData = await geoRes.json();
      if (!geoData.results || geoData.results.length === 0) {
        throw new Error("City not found. Try another name.");
      }

      const { latitude, longitude, name: cityName, country } = geoData.results[0];

      // 2. Coordinates -> weather
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
          `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
          `&hourly=temperature_2m,weather_code,is_day` +
          `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
          `&timezone=auto&forecast_days=7`
      );
      if (!res.ok) throw new Error("Failed to fetch weather data.");

      const data = await res.json();
      setWeather({
        city: cityName,
        country,
        current: data.current,
        hourly: data.hourly,
        daily: data.daily,
      });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Load a default city when the app opens
  useEffect(() => {
    fetchWeather(DEFAULT_CITY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!city.trim()) {
      setError("Enter a valid city name.");
      return;
    }
    fetchWeather(city.trim());
  };

  const theme = weather
    ? getTheme(weather.current.weather_code, weather.current.is_day)
    : "clear";

  // Next 24 hours, starting from the current hour
  const getHours = () => {
    const { time, temperature_2m, weather_code, is_day } = weather.hourly;
    const now = weather.current.time.slice(0, 13);
    const start = Math.max(0, time.findIndex((t) => t.slice(0, 13) === now));
    return time.slice(start, start + 24).map((t, i) => ({
      label:
        i === 0
          ? "Now"
          : new Date(t).toLocaleTimeString("en-US", { hour: "numeric" }),
      temp: temperature_2m[start + i],
      code: weather_code[start + i],
      isDay: is_day[start + i],
    }));
  };

  const formatDay = (dateStr, i) =>
    i === 0
      ? "Today"
      : new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", {
          weekday: "short",
        });

  return (
    <div className={`app ${theme}`}>
      <header className="topbar">
        <span className="logo">☁️ SkyCast</span>

        <form className="search" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Search city..."
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <button type="submit" aria-label="Search">
            🔍
          </button>
        </form>
      </header>

      {error && <p className="message error">{error}</p>}
      {loading && <p className="message">Loading weather...</p>}

      {weather && (
        <main className="content">
          {/* Current conditions */}
          <section className="hero">
            <h1>
              {weather.city}, {weather.country}
            </h1>
            <p className="date">
              {new Date(weather.current.time).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </p>

            <div className="hero-main">
              <span className="hero-icon">
                {icon(weather.current.weather_code, weather.current.is_day)}
              </span>
              <span className="hero-temp">
                {Math.round(weather.current.temperature_2m)}°
              </span>
            </div>

            <p className="condition">{describe(weather.current.weather_code)}</p>
            <p className="range">
              H: {Math.round(weather.daily.temperature_2m_max[0])}° &nbsp; L:{" "}
              {Math.round(weather.daily.temperature_2m_min[0])}°
            </p>
          </section>

          {/* Quick stats */}
          <section className="stats">
            <div className="tile">
              <span>Feels like</span>
              <strong>{Math.round(weather.current.apparent_temperature)}°</strong>
            </div>
            <div className="tile">
              <span>Humidity</span>
              <strong>{weather.current.relative_humidity_2m}%</strong>
            </div>
            <div className="tile">
              <span>Wind</span>
              <strong>{Math.round(weather.current.wind_speed_10m)} km/h</strong>
            </div>
            <div className="tile">
              <span>Chance of rain</span>
              <strong>{weather.daily.precipitation_probability_max[0] ?? 0}%</strong>
            </div>
          </section>

          {/* Hourly */}
          <section className="panel">
            <h3>Hourly forecast</h3>
            <div className="hourly">
              {getHours().map((h, i) => (
                <div className="hour" key={i}>
                  <span>{h.label}</span>
                  <span className="hour-icon">{icon(h.code, h.isDay)}</span>
                  <strong>{Math.round(h.temp)}°</strong>
                </div>
              ))}
            </div>
          </section>

          {/* 7-day */}
          <section className="panel">
            <h3>7-day forecast</h3>
            <ul className="daily">
              {(() => {
                const { time, weather_code, temperature_2m_max, temperature_2m_min } =
                  weather.daily;
                const weekMin = Math.min(...temperature_2m_min);
                const weekMax = Math.max(...temperature_2m_max);
                const range = weekMax - weekMin || 1;

                return time.map((date, i) => {
                  const lo = temperature_2m_min[i];
                  const hi = temperature_2m_max[i];
                  return (
                    <li className="day-row" key={date}>
                      <span className="day">{formatDay(date, i)}</span>
                      <span className="day-icon">{icon(weather_code[i])}</span>
                      <span className="low">{Math.round(lo)}°</span>
                      <div className="bar">
                        <span
                          style={{
                            left: `${((lo - weekMin) / range) * 100}%`,
                            width: `${((hi - lo) / range) * 100}%`,
                          }}
                        />
                      </div>
                      <span className="high">{Math.round(hi)}°</span>
                    </li>
                  );
                });
              })()}
            </ul>
          </section>
        </main>
      )}

    <footer className="footer">
  <div className="footer-content">
    <h3>SkyCast</h3>

    <a
      href="https://github.com/ayo9995"
      target="_blank"
      rel="noopener noreferrer"
      className="github-link"
    >
      <i className="bi bi-github"></i>
      GitHub
    </a>
  </div>

  <p>© 2026 SkyCast. All rights reserved.</p>
  <p>Weather data provided by Open-Meteo.</p>
  <p className="built-by">
  Built by <strong>Aremu Shaban Ayomide</strong>
</p>
</footer>
    </div>
  );
};

export default App;