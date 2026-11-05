const express = require("express");
const pool = require("../config/db");
const {
    getAllCountries,
    getCountryByCode,
    upsertCountry,
} = require("../services/countryRepository");
const {
    fetchCountryByCode,
    fetchAllCountries,
} = require("../services/countriesApi");
const { parseCountry } = require("../services/countryParser");

const router = express.Router();

const CODE_PATTERN = /^[A-Z]{3}$/;

function sendError(res, status, message) {
    return res.status(status).json({ success: false, error: { message } });
}

function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNullableString(value) {
    return value === null || typeof value === "string";
}

function isStringArray(value) {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
}

// Każde pole powierzchni jest opcjonalne, ale jeśli występuje, musi być liczbą >= 0.
function isValidAreaValue(value) {
    return (
        value == null ||
        (typeof value === "number" && Number.isFinite(value) && value >= 0)
    );
}

// area może być null albo obiektem z kilometers, miles, oboma polami lub żadnym.
function isValidArea(area) {
    return (
        area === null ||
        (isPlainObject(area) &&
        isValidAreaValue(area.kilometers) &&
        isValidAreaValue(area.miles))
    );
}
//sync with API
router.get("/", async (req, res, next) => {
    try {
        const countries = await getAllCountries();
        res.json({ success: true, data: countries });
    } catch (error) {
        next(error);
    }
});

router.post("/sync", async (req, res, next) => {
    try {
        const rawCountries = await fetchAllCountries();

        let synced = 0;
        const errors = [];

        for (const raw of rawCountries) {
            try {
                await upsertCountry(parseCountry(raw));
                synced++;
            } catch (error) {
                errors.push({
                    code: raw?.codes?.alpha_3 ?? "UNKNOWN",
                    message: error.message,
                });
            }
        }

        const countries = await getAllCountries();

        res.status(errors.length > 0 ? 207 : 200).json({
            success: errors.length === 0,
            message:
            errors.length === 0
            ? "Synchronizacja zakończona."
            : "Synchronizacja zakończona częściowo.",
            data: countries,
            synced,
            failed: errors.length,
            errors,
        });
    } catch (error) {
        next(error);
    }
});

router.get("/:code", async (req, res, next) => {
    try {
        const code = req.params.code.toUpperCase();

        if (!CODE_PATTERN.test(code)) {
            return sendError(res, 400, "Nieprawidłowy kod państwa");
        }

        let country = await getCountryByCode(code);

        if (!country) {
            // parseCountry rzuca błąd przy nieprawidłowych danych z API.
            const raw = await fetchCountryByCode(code);
            country = await upsertCountry(parseCountry(raw));
        }

        res.json({ success: true, data: country });
    } catch (error) {
        if (error.status === 404) {
            return sendError(res, 404, "Nie znaleziono państwa");
        }

        next(error);
    }
});

router.post("/", async (req, res, next) => {
    try {
        const {
            cca3,
            cca2 = null,
            nameCommon,
            officialName = null,
            capital = [],
            region = null,
            subregion = null,
            population,
            area = null,
            languages = {},
            currencies = {},
            flagUrl = null,
            units = {},
            timezones = [],
            numberFormat = {},
            memberships = {},
            drivingSide = null,
            borders = [],
        } = req.body;

        if (
            typeof cca3 !== "string" ||
            !/^[A-Z]{3}$/i.test(cca3) ||
            typeof nameCommon !== "string" ||
            !nameCommon.trim() ||
            !Number.isSafeInteger(population) ||
            population < 0
        ) {
            return sendError(res, 400, "Nieprawidłowe dane państwa");
        }

        if (
            (cca2 !== null &&
            (typeof cca2 !== "string" || !/^[A-Z]{2}$/i.test(cca2))) ||
            !isNullableString(officialName) ||
            !isNullableString(region) ||
            !isNullableString(subregion) ||
            !isStringArray(capital) ||
            !isValidArea(area) ||
            !isPlainObject(languages) ||
            !isPlainObject(currencies) ||
            (flagUrl !== null &&
            (typeof flagUrl !== "string" ||
            !/^https:\/\/[^\s]+$/i.test(flagUrl))) ||
            !isPlainObject(units) ||
            !isStringArray(timezones) ||
            !isPlainObject(numberFormat) ||
            !isPlainObject(memberships) ||
            !Object.values(memberships).every((value) => typeof value === "boolean") ||
            !(drivingSide === null || drivingSide === "left" || drivingSide === "right") ||
            !isStringArray(borders) ||
            !borders.every((code) => /^[A-Z]{3}$/i.test(code))
        ) {
            return sendError(res, 400, "Nieprawidłowy format pól państwa");
        }

        // upsertCountry nadpisuje istniejący rekord, więc duplikat wykrywamy tutaj.
        if (await getCountryByCode(cca3)) {
            return sendError(res, 409, "Państwo o takim kodzie już istnieje");
        }

        // Dane z żądania trafiają przez ten sam parser co dane z synchronizacji,
        // dlatego najpierw zamieniamy je na format REST Countries API.
        const parsed = parseCountry(
            {
                codes: { alpha_2: cca2, alpha_3: cca3 },
                names: { common: nameCommon, official: officialName },
                capitals: capital,
                region,
                subregion,
                population,
                area,
                languages,
                currencies,
                flag: { url: flagUrl },
                units,
                timezones,
                number_format: numberFormat,
                memberships,
                cars: { driving_side: drivingSide },
                borders,
            },
            { requireAlpha2: false }
        );

        const country = await upsertCountry(parsed);

        res.status(201).json({ success: true, data: country });
    } catch (error) {
        // Naruszenie unikalności, np. cca2 należące już do innego kraju.
        if (error.code === "23505") {
            return sendError(res, 409, "Państwo o takim kodzie już istnieje");
        }

        next(error);
    }
});

router.put("/:code", async (req, res, next) => {
    try {
        const code = req.params.code.toUpperCase();
        const { nameCommon, population, region } = req.body;

        if (!CODE_PATTERN.test(code)) {
            return sendError(res, 400, "Nieprawidłowy kod państwa");
        }

        if (
            typeof nameCommon !== "string" ||
            !nameCommon.trim() ||
            !Number.isSafeInteger(population) ||
            population < 0 ||
            !isNullableString(region)
        ) {
            return sendError(res, 400, "Nieprawidłowe dane aktualizacji");
        }

        const result = await pool.query(
            `UPDATE countries
            SET name_common = $1,
            population = $2,
            region = $3,
            updated_at = CURRENT_TIMESTAMP
            WHERE cca3 = $4
            RETURNING *`,
            [nameCommon.trim(), population, region, code]
        );

        if (!result.rowCount) {
            return sendError(res, 404, "Nie znaleziono państwa");
        }

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        next(error);
    }
});

router.delete("/:code", async (req, res, next) => {
    try {
        const code = req.params.code.toUpperCase();

        if (!CODE_PATTERN.test(code)) {
            return sendError(res, 400, "Nieprawidłowy kod państwa");
        }

        const result = await pool.query(
            "DELETE FROM countries WHERE cca3 = $1 RETURNING cca3",
            [code]
        );

        if (!result.rowCount) {
            return sendError(res, 404, "Nie znaleziono państwa");
        }

        res.json({ success: true, data: { deleted: result.rows[0].cca3 } });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
