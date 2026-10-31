const pool = require("../config/db");

/** Zapisuje wartość jako JSON, a brak wartości jako SQL NULL (nie JSON null). */
function toJson(value) {
    return value == null ? null : JSON.stringify(value);
}

async function upsertCountry(country) {
    const query = `
    INSERT INTO countries (
        cca3, cca2, name_common, official_name,
        capital, region, subregion, population,
        area, languages, currencies, flag_url,
        units, timezones, number_format, memberships,
        driving_side, borders, updated_at
    )
    VALUES (
        $1, $2, $3, $4, $5::jsonb, $6, $7, $8,
        $9::jsonb, $10::jsonb, $11::jsonb, $12,
        $13::jsonb, $14::jsonb, $15::jsonb, $16::jsonb,
        $17, $18::jsonb, CURRENT_TIMESTAMP
    )
    ON CONFLICT (cca3) DO UPDATE SET
    cca2 = EXCLUDED.cca2,
    name_common = EXCLUDED.name_common,
    official_name = EXCLUDED.official_name,
    capital = EXCLUDED.capital,
    region = EXCLUDED.region,
    subregion = EXCLUDED.subregion,
    population = EXCLUDED.population,
    area = EXCLUDED.area,
    languages = EXCLUDED.languages,
    currencies = EXCLUDED.currencies,
    flag_url = EXCLUDED.flag_url,
    units = EXCLUDED.units,
    timezones = EXCLUDED.timezones,
    number_format = EXCLUDED.number_format,
    memberships = EXCLUDED.memberships,
    driving_side = EXCLUDED.driving_side,
    borders = EXCLUDED.borders,
    updated_at = CURRENT_TIMESTAMP
    RETURNING *;
    `;

    const values = [
        country.cca3,
        country.cca2,
        country.name_common,
        country.official_name,
        toJson(country.capital),
        country.region,
        country.subregion,
        country.population,
        toJson(country.area),
        toJson(country.languages),
        toJson(country.currencies),
        country.flag_url,
        toJson(country.units),
        toJson(country.timezones),
        toJson(country.number_format),
        toJson(country.memberships),
        country.driving_side,
        toJson(country.borders),
    ];

    const result = await pool.query(query, values);
    return result.rows[0];
}

async function getAllCountries() {
    const result = await pool.query(
        "SELECT * FROM countries ORDER BY name_common"
    );
    return result.rows;
}

async function getCountryByCode(code) {
    const result = await pool.query(
        "SELECT * FROM countries WHERE cca3 = $1",
        [code.toUpperCase()]
    );

    return result.rows[0] ?? null;
}

module.exports = {
    upsertCountry,
    getAllCountries,
    getCountryByCode,
};
