import { useEffect, useState } from "react";
import "./App.css";
//connects with api, set as localhost
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

const popSteps = [0, 100000, 500000, 1000000, 5000000, 10000000, 25000000, 50000000, 100000000, 200000000, 500000000, 2000000000];
const areaSteps = [0, 1000, 10000, 50000, 100000, 300000, 500000, 1000000, 2000000, 5000000, 20000000];

function shortNum(n) {
  if (n >= 1000000000) return Math.round(n / 100000000) / 10 + "B";
  if (n >= 1000000) return Math.round(n / 100000) / 10 + "M";
  if (n >= 1000) return Math.round(n / 100) / 10 + "K";
  return n;
}

function tzHours(tz) {
  let h = parseInt(tz.slice(3));
  if (isNaN(h)) return 0;
  return h;
}

function rangePoints(value, steps, min, max) {
  if (value >= steps[min] && value <= steps[max]) return 1;
  if (min > 0 && value >= steps[min - 1] && value < steps[min]) return 0.5;
  if (max < steps.length - 1 && value > steps[max] && value <= steps[max + 1]) return 0.5;
  return 0;
}


//main app
//sets up all variables to display data
function App() {
  const [countries, setCountries] = useState([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [page, setPage] = useState("home");

  const [results, setResults] = useState([]);

  const [totalMatches, setTotalMatches] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [region, setRegion] = useState("");
  const [popMin, setPopMin] = useState(0);
  const [popMax, setPopMax] = useState(popSteps.length - 1);
  const [drivingSide, setDrivingSide] = useState("");
  const [subregion, setSubregion] = useState("");
  const [language, setLanguage] = useState("");
  const [currency, setCurrency] = useState("");
  const [areaMin, setAreaMin] = useState(0);
  const [areaMax, setAreaMax] = useState(areaSteps.length - 1);
  const [neighbors, setNeighbors] = useState("");
  const [useTimezone, setUseTimezone] = useState(false);
  const [timezone, setTimezone] = useState(0);
  const [units, setUnits] = useState("");
  const [member, setMember] = useState("");
//asynchronous function to get information from backends database
  async function getCountries() {
    const res = await fetch(API_URL + "/countries");
    const data = await res.json();
    if (data.data) {
      let list = data.data;
      for (let i = 0; i < list.length; i++) {
        if (!Array.isArray(list[i].timezones)) list[i].timezones = [];
        if (!Array.isArray(list[i].borders)) list[i].borders = [];
        if (!Array.isArray(list[i].capital)) list[i].capital = [];
        if (!list[i].units) list[i].units = {};
        if (!list[i].languages) list[i].languages = {};
        if (!list[i].currencies) list[i].currencies = {};
        if (!list[i].memberships) list[i].memberships = {};
        list[i].population = Number(list[i].population) || 0;
      }
      setCountries(list);
    } else {
      alert("could not get countries from backend");
    }
  }

  useEffect(() => {
    getCountries();
  }, []);
//refreshing countries list
  async function refresh() {
    setRefreshing(true);
    await fetch(API_URL + "/countries/sync", { method: "POST" });
    await getCountries();
    setRefreshing(false);
  }
  function clearAll() {
    setRegion("");
    setPopMin(0);
    setPopMax(popSteps.length - 1);
    setDrivingSide("");
    setSubregion("");
    setLanguage("");
    setCurrency("");
    setAreaMin(0);
    setAreaMax(areaSteps.length - 1);
    setNeighbors("");
    setUseTimezone(false);
    setTimezone(0);
    setUnits("");
    setMember("");
  }
  //information display for a specific country
  //displays it to the user
  function getMatch(country) {
    let points = 0;
    let total = 0;
    let checks = [];

    if (region != "") {
      total++;
      let p = country.region == region ? 1 : 0;
      points += p;
      checks.push({ name: "Region", wanted: region, value: country.region || "?", points: p });
    }
    if (popMin != 0 || popMax != popSteps.length - 1) {
      total++;
      let p = rangePoints(country.population, popSteps, popMin, popMax);
      points += p;
      let wanted = shortNum(popSteps[popMin]) + " - " + (popMax == popSteps.length - 1 ? "any" : shortNum(popSteps[popMax]));
      checks.push({ name: "Population", wanted: wanted, value: shortNum(country.population), points: p });
    }
    if (drivingSide != "") {
      total++;
      let p = country.driving_side == drivingSide ? 1 : 0;
      points += p;
      checks.push({ name: "Driving side", wanted: drivingSide, value: country.driving_side || "?", points: p });
    }
    if (subregion != "") {
      total++;
      let p = country.subregion == subregion ? 1 : 0;
      points += p;
      checks.push({ name: "Subregion", wanted: subregion, value: country.subregion || "?", points: p });
    }
    if (language != "") {
      total++;
      let langs = Object.values(country.languages);
      let p = langs.includes(language) ? 1 : 0;
      points += p;
      checks.push({ name: "Language", wanted: language, value: langs.slice(0, 3).join(", ") || "?", points: p });
    }
    if (currency != "") {
      total++;
      let currs = Object.keys(country.currencies);
      let p = currs.includes(currency) ? 1 : 0;
      points += p;
      checks.push({ name: "Currency", wanted: currency, value: currs.join(", ") || "?", points: p });
    }
    if (areaMin != 0 || areaMax != areaSteps.length - 1) {
      total++;
      let km = country.area ? country.area.kilometers : 0;
      let p = rangePoints(km, areaSteps, areaMin, areaMax);
      points += p;
      let wanted = shortNum(areaSteps[areaMin]) + " - " + (areaMax == areaSteps.length - 1 ? "any" : shortNum(areaSteps[areaMax])) + " km²";
      checks.push({ name: "Area", wanted: wanted, value: shortNum(km) + " km²", points: p });
    }
    if (neighbors != "") {
      total++;
      let hasNeighbors = country.borders.length > 0;
      let p = 0;
      if ((neighbors == "yes" && hasNeighbors) || (neighbors == "no" && !hasNeighbors)) p = 1;
      points += p;
      checks.push({
        name: "Neighbours",
        wanted: neighbors == "yes" ? "has neighbours" : "no borders",
        value: country.borders.length + " neighbours",
        points: p,
      });
    }
    if (useTimezone) {
      total++;
      let closest = 100;
      let closestTz = "?";
      for (let i = 0; i < country.timezones.length; i++) {
        let diff = Math.abs(tzHours(country.timezones[i]) - timezone);
        if (diff < closest) {
          closest = diff;
          closestTz = country.timezones[i];
        }
      }
      let p = Math.max(0, 1 - closest / 3);
      points += p;
      checks.push({ name: "Timezone", wanted: "UTC" + (timezone >= 0 ? "+" + timezone : timezone), value: closestTz, points: p });
    }
    if (units != "") {
      total++;
      let p = country.units.measurement_system == units ? 1 : 0;
      points += p;
      checks.push({ name: "Units", wanted: units, value: country.units.measurement_system || "?", points: p });
    }
    if (member != "") {
      total++;
      let p = country.memberships[member] == true ? 1 : 0;
      points += p;
      checks.push({ name: "Member of", wanted: member.toUpperCase(), value: p == 1 ? "yes" : "no", points: p });
    }
    if (total == 0) {
      return { percent: 100, checks: checks };
    }

    return { percent: Math.round((points / total) * 100), checks: checks };
  }

  function find() {
    if (countries.length == 0) {
      alert("no countries, click refresh data first");
      return;
    }

    setPage("searching");

    setTimeout(() => {
      let list = [];

      for (let i = 0; i < countries.length; i++) {
        let match = getMatch(countries[i]);
        if (match.percent > 0) {
          list.push({ country: countries[i], percent: match.percent, checks: match.checks });
        }
      }

      list.sort((a, b) => b.percent - a.percent);
      console.log(list);

      setTotalMatches(list.length);
      setResults(list.slice(0, 5));
      setPage("results");
    }, 2500);
  }
//a
  let regions = [];
  let subregions = [];
  let languages = [];
  let currencies = [];
  let unitTypes = [];
  let memberships = [];
  let hasArea = false;
  let hasBorders = false;
  let hasDriving = false;
  let hasTimezones = false;

  for (let i = 0; i < countries.length; i++) {
    let c = countries[i];

    if (c.region && !regions.includes(c.region)) {
      regions.push(c.region);
    }
    if (c.subregion && !subregions.includes(c.subregion) && (region == "" || c.region == region)) {
      subregions.push(c.subregion);
    }
    for (let lang of Object.values(c.languages)) {
      if (!languages.includes(lang)) {
        languages.push(lang);
      }
    }
    for (let code of Object.keys(c.currencies)) {
      if (!currencies.includes(code)) {
        currencies.push(code);
      }
    }
    if (c.units.measurement_system && !unitTypes.includes(c.units.measurement_system)) {
      unitTypes.push(c.units.measurement_system);
    }
    for (let key of Object.keys(c.memberships)) {
      if (c.memberships[key] == true && !memberships.includes(key)) {
        memberships.push(key);
      }
    }
    if (c.area && c.area.kilometers) hasArea = true;
    if (c.borders.length > 0) hasBorders = true;
    if (c.driving_side) hasDriving = true;
    if (c.timezones.length > 0) hasTimezones = true;
  }

  regions.sort();
  subregions.sort();
  languages.sort();
  currencies.sort();
  memberships.sort();

  let hasAdvanced = subregions.length > 0 || languages.length > 0 || currencies.length > 0 || hasArea || hasBorders || hasTimezones || unitTypes.length > 0 || memberships.length > 0;




  function getColor(percent) {
    if (percent >= 80) {
      return "green";
    } else if (percent >= 50) {
      return "orange";
    } else {
      return "red";
    }
  }
//flagi backup
  function getFlag(country) {
    if (country.flag_url) return country.flag_url;
    if (country.cca2) return "https://flagcdn.com/w80/" + country.cca2.toLowerCase() + ".png";
    return "";
  }

  return (
    <div className="page">
      <div className={"earth earth-" + page} onClick={() => { if (page == "results") setPage("home") }}>
        <div className="land"></div>
        <div className="clouds"></div>
        <div className="shade"></div>
      </div>

      {page == "home" && (
        <div className="corner">
          <button onClick={refresh}>{refreshing ? "Refreshing..." : "Refresh data"}</button>
        </div>
      )}

      <div className={page == "home" ? "home" : "home hidden"}>
        <h1 className="title">ROAM</h1>
        <p className="subtitle">pick what you want, we find where you belong</p>

        <div className="filters-box">
          <div className="filter-row">
            <span className="filter-name">Region</span>
            <div className="chips">
              {regions.map((r) => (
                <button
                  key={r}
                  className={region == r ? "chip active" : "chip"}
                  onClick={() => { setRegion(region == r ? "" : r); setSubregion(""); }}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>


          <div className="filter-row">
            <span className="filter-name">
              Population: {shortNum(popSteps[popMin])} - {popMax == popSteps.length - 1 ? "any" : shortNum(popSteps[popMax])}
            </span>
            <div className="sliders">
              <input
                type="range"
                min="0"
                max={popSteps.length - 1}
                value={popMin}
                onChange={(e) => {
                  let v = Number(e.target.value);
                  setPopMin(v);
                  if (v > popMax) setPopMax(v);
                }}
              />
              <input
                type="range"
                min="0"
                max={popSteps.length - 1}
                value={popMax}
                onChange={(e) => {
                  let v = Number(e.target.value);
                  setPopMax(v);
                  if (v < popMin) setPopMin(v);
                }}
              />
            </div>
          </div>

          {hasDriving && (
            <div className="filter-row">
              <span className="filter-name">Driving side</span>
              <div className="chips">
                <button className={drivingSide == "left" ? "chip active" : "chip"} onClick={() => setDrivingSide(drivingSide == "left" ? "" : "left")}>⬅ Left</button>
                <button className={drivingSide == "right" ? "chip active" : "chip"} onClick={() => setDrivingSide(drivingSide == "right" ? "" : "right")}>Right ➡</button>
              </div>
            </div>
          )}

          {hasAdvanced && (
            <button className="link-btn" onClick={() => setShowAdvanced(!showAdvanced)}>
              {showAdvanced ? "▲ Less filters" : "▼ Advanced filters"}
            </button>
          )}

          {showAdvanced && (
            <div className="advanced">
              {subregions.length > 0 && (
                <div className="filter-row">
                  <span className="filter-name">Subregion</span>
                  <select value={subregion} onChange={(e) => setSubregion(e.target.value)}>
                    <option value="">Any</option>
                    {subregions.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}
              {languages.length > 0 && (
                <div className="filter-row">
                  <span className="filter-name">Language</span>
                  <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                    <option value="">Any</option>
                    {languages.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              )}
              {currencies.length > 0 && (
                <div className="filter-row">
                  <span className="filter-name">Currency</span>
                  <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                    <option value="">Any</option>
                    {currencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}
              {memberships.length > 0 && (
                <div className="filter-row">
                  <span className="filter-name">Member of</span>
                  <select value={member} onChange={(e) => setMember(e.target.value)}>
                    <option value="">Any</option>
                    {memberships.map((m) => (
                      <option key={m} value={m}>{m.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
              )}
              {hasArea && (
                <div className="filter-row">
                  <span className="filter-name">
                    Area: {shortNum(areaSteps[areaMin])} - {areaMax == areaSteps.length - 1 ? "any" : shortNum(areaSteps[areaMax])} km²
                  </span>
                  <div className="sliders">
                    <input
                      type="range"
                      min="0"
                      max={areaSteps.length - 1}
                      value={areaMin}
                      onChange={(e) => {
                        let v = Number(e.target.value);
                        setAreaMin(v);
                        if (v > areaMax) setAreaMax(v);
                      }}
                    />
                    <input
                      type="range"
                      min="0"
                      max={areaSteps.length - 1}
                      value={areaMax}
                      onChange={(e) => {
                        let v = Number(e.target.value);
                        setAreaMax(v);
                        if (v < areaMin) setAreaMin(v);
                      }}
                    />
                  </div>
                </div>
              )}
              {hasTimezones && (
                <div className="filter-row">
                  <label className="filter-name">
                    <input type="checkbox" checked={useTimezone} onChange={(e) => setUseTimezone(e.target.checked)} />
                    Timezone: UTC{timezone >= 0 ? "+" + timezone : timezone}
                  </label>
                  <input
                    type="range"
                    min="-12"
                    max="14"
                    value={timezone}
                    disabled={!useTimezone}
                    onChange={(e) => setTimezone(Number(e.target.value))}
                  />
                </div>
              )}
              {hasBorders && (
                <div className="filter-row">
                  <span className="filter-name">Neighbours</span>
                  <div className="chips">
                    <button className={neighbors == "yes" ? "chip active" : "chip"} onClick={() => setNeighbors(neighbors == "yes" ? "" : "yes")}>Has neighbours</button>
                    <button className={neighbors == "no" ? "chip active" : "chip"} onClick={() => setNeighbors(neighbors == "no" ? "" : "no")}>Island / no borders</button>
                  </div>
                </div>
              )}
              {unitTypes.length > 0 && (
                <div className="filter-row">
                  <span className="filter-name">Units</span>
                  <div className="chips">
                    {unitTypes.map((u) => (
                      <button key={u} className={units == u ? "chip active" : "chip"} onClick={() => setUnits(units == u ? "" : u)}>{u}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="bottom-buttons">
            <button className="link-btn" style={{ color: "#ff9a9a" }} onClick={clearAll}>Clear all</button>
            <button className="find-btn" onClick={find}>FIND</button>
          </div>
        </div>
      </div>


      {page == "searching" && <p className="searching-text">Searching the world...</p>}





      {page == "results" && (
        <div className="results">
          <div className="results-top">
            <div>
              <h2>Your top {results.length} matches</h2>
              <p className="grey">out of {totalMatches} countries that matched at least a bit</p>
            </div>
            <button className="find-btn" onClick={() => setPage("home")}>New search</button>
          </div>

          {results.length == 0 && <p>Nothing found :( try other filters</p>}

          <div className="podium">
            {results.map((r, index) => (
              <div className={index == 0 ? "top-card first" : "top-card"} key={r.country.cca3}>
                <span className="rank">#{index + 1}</span>
                {getFlag(r.country) != "" && (
                  <img className="big-flag" src={getFlag(r.country)} alt="" onError={(e) => (e.target.style.display = "none")} />
                )}
                <h3>{r.country.name_common}</h3>
                <p className="grey">{r.country.capital.join(", ")}</p>
                <span className={"percent " + getColor(r.percent)}>{r.percent}%</span>
              </div>
            ))}
          </div>
          {results.length > 0 && results[0].checks.length == 0 && (
            <p className="grey" style={{ textAlign: "center" }}>you didnt pick any filters so everything matches 100% lol</p>
          )}

          {results.length > 0 && results[0].checks.length > 0 && (
            <div className="table-wrap">
              <table className="compare">
                <thead>
                  <tr>
                    <th>Filter</th>
                    <th className="you">You want</th>
                    {results.map((r) => (
                      <th key={r.country.cca3}>{r.country.name_common}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results[0].checks.map((check, i) => (
                    <tr key={check.name}>
                      <td className="row-name">{check.name}</td>
                      <td className="you">{check.wanted}</td>
                      {results.map((r) => (
                        <td key={r.country.cca3} className={r.checks[i].points == 1 ? "good" : r.checks[i].points > 0 ? "ok" : "bad"}>
                          {r.checks[i].points == 1 ? " " : r.checks[i].points > 0 ? " " : " "}
                          {r.checks[i].value}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td className="row-name">Match</td>
                    <td className="you">100%</td>
                    {results.map((r) => (
                      <td key={r.country.cca3}>{r.percent}%</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;

