import { useCallback, useEffect, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

// Backend zwraca błędy jako { error: { message } }, a komunikaty sync jako { message }.
function getErrorMessage(result, fallback) {
  return result?.error?.message || result?.message || fallback;
}

function formatNumber(value) {
  return Number(value).toLocaleString("pl-PL");
}

function App() {
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [search, setSearch] = useState("");

  // Pobiera wyłącznie dane, które są już zapisane w PostgreSQL.
  // Zwraca true, jeśli odczyt się powiódł.
  const loadCountries = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/countries`);
      const result = await response.json();

      if (!response.ok || result.success === false) {
        throw new Error(
          getErrorMessage(result, "Nie udało się pobrać krajów.")
        );
      }

      setCountries(result.data);
      setLastUpdated(new Date());
      return true;
    } catch (err) {
      setError(err.message || "Nie można połączyć się z backendem.");
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  // Uruchamia się tylko przy wejściu na stronę.
  useEffect(() => {
    loadCountries();
  }, [loadCountries]);

  // Synchronizacja z zewnętrznym API następuje wyłącznie po kliknięciu.
  async function handleRefresh() {
    setRefreshing(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/countries/sync`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Nie udało się zaktualizować danych.")
        );
      }

      // Po synchronizacji ponownie odczytujemy dane z PostgreSQL.
      // loadCountries czyści błąd, więc komunikat o częściowej synchronizacji
      // ustawiamy dopiero po odczycie.
      const loaded = await loadCountries();

      if (loaded && result.success === false) {
        setError(
          `${result.message} Zaktualizowano: ${result.synced}, błędy: ${result.failed}.`
        );
      }
    } catch (err) {
      setError(err.message || "Wystąpił błąd podczas aktualizacji.");
    } finally {
      setRefreshing(false);
    }
  }

  const query = search.trim().toLowerCase();

  const filteredCountries = countries.filter(
    (country) =>
    country.name_common.toLowerCase().includes(query) ||
    (country.cca2 ?? "").toLowerCase().includes(query) ||
    country.cca3.toLowerCase().includes(query)
  );

  return (
    <main className="app">
      <header className="topbar">
        <div>
          <p className="eyebrow">COUNTRIES DATABASE</p>
          <h1>Countries</h1>
          <p className="subtitle">Dane krajów zapisane w PostgreSQL</p>
        </div>

        <button
          className="refresh-button"
          onClick={handleRefresh}
          disabled={refreshing || loading}
          >
          {refreshing ? (
            <>
            <span className="spinner" />
            Aktualizowanie...
            </>
          ) : (
            <>
            <span aria-hidden="true">↻</span>
            Refresh
            </>
          )}
        </button>
      </header>

      <section className="stats">
        <div className="stat-card">
          <span className="stat-label">Liczba krajów</span>
          <strong>{countries.length}</strong>
        </div>

        <div className="stat-card">
          <span className="stat-label">Źródło danych</span>
          <strong>PostgreSQL</strong>
        </div>

        <div className="stat-card">
          <span className="stat-label">Ostatni odczyt</span>
          <strong className="time-value">
          {lastUpdated ? lastUpdated.toLocaleTimeString("pl-PL") : "—"}
          </strong>
        </div>
      </section>

      <section className="content">
        <div className="table-toolbar">
          <div>
            <h2>Lista krajów</h2>
            <p>Wyszukuj kraje zapisane w bazie danych.</p>
          </div>

          <input
          className="search-input"
          type="search"
          placeholder="Szukaj kraju lub kodu..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        {error && (
          <div className="error-message" role="alert">
            <strong>Wystąpił błąd</strong>
            <p>{error}</p>
          </div>
        )}

        {loading ? (
          <div className="empty-state">Wczytywanie danych...</div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Kod</th>
                  <th>Nazwa kraju</th>
                  <th>Stolica</th>
                  <th>Region</th>
                  <th>Populacja</th>
                  <th>Powierzchnia (km²)</th>
                </tr>
              </thead>

              <tbody>
              {filteredCountries.map((country) => (
                <tr key={country.cca3}>
                  <td>
                    <span className="country-code">{country.cca3}</span>
                  </td>
                  <td>
                    <strong>{country.name_common}</strong>
                    <span className="official-name">
                    {country.official_name ?? ""}
                    </span>
                  </td>
                  <td>{country.capital.join(", ") || "—"}</td>
                  <td>
                    <span className="region-tag">
                    {country.region || "—"}
                    </span>
                  </td>
                  <td>
                    {country.population == null
                      ? "—"
                      : formatNumber(country.population)}
                  </td>
                  <td>
                    {/* area to obiekt; może mieć kilometers, miles, oba pola lub żadnego */}
                    {country.area?.kilometers == null
                      ? "—"
                      : formatNumber(country.area.kilometers)}
                  </td>
                </tr>
              ))}
              </tbody>
            </table>

            {filteredCountries.length === 0 && (
              <div className="empty-state">
                {countries.length === 0
                  ? "Baza nie zawiera jeszcze żadnych krajów."
                  : "Nie znaleziono pasujących krajów."}
              </div>
            )}
          </div>
        )}

        <footer className="table-footer">
          Wyświetlono {filteredCountries.length} z {countries.length} krajów
        </footer>
      </section>
    </main>
  );
}

export default App;
