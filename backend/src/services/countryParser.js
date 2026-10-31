// src/services/countryParser.js

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** Zwraca przyciętą wartość tekstową albo null. */
function cleanString(value) {
    if (typeof value !== "string") {
        return null;
    }

    const cleaned = value.trim();
    return cleaned.length > 0 ? cleaned : null;
}

/** Normalizuje kod kraju do wielkich liter i sprawdza jego długość. */
function normalizeCode(value, length) {
    const code = cleanString(value)?.toUpperCase();

    if (!code || !new RegExp(`^[A-Z]{${length}}$`).test(code)) {
        return null;
    }

    return code;
}

/** Odczytuje stolice (tablica obiektów lub tekstów). */
function parseCapitals(value) {
    if (!Array.isArray(value)) {
        return [];
    }

    return [
        ...new Set(
            value
            .map((capital) =>
            isObject(capital)
            ? cleanString(capital.name)
            : cleanString(capital)
            )
            .filter(Boolean)
        ),
    ];
}

/** Normalizuje języki (tablica obiektów lub obiekt klucz-wartość). */
function parseLanguages(value) {
    const languages = {};

    if (Array.isArray(value)) {
        for (const language of value) {
            if (!isObject(language)) {
                continue;
            }

            const code = cleanString(
                language.code ?? language.id ?? language.iso639_1
            );
            const name = cleanString(
                language.name ?? language.common ?? language.official
            );

            if (name) {
                languages[code ?? name] = name;
            }
        }
    } else if (isObject(value)) {
        for (const [key, name] of Object.entries(value)) {
            const cleanedName = cleanString(name);

            if (cleanedName) {
                languages[key] = cleanedName;
            }
        }
    }

    return languages;
}

/**
 * Normalizuje waluty do obiektu { KOD: { name, symbol } }.
 * API v5 zwraca tablicę { code, name, symbol }; obsługiwany jest też
 * obiekt klucz-wartość.
 */
function parseCurrencies(value) {
    const entries = Array.isArray(value)
    ? value.map((currency) => [
        isObject(currency) ? cleanString(currency.code) : null,
                currency,
    ])
    : isObject(value)
    ? Object.entries(value)
    : [];

    const currencies = {};

    for (const [code, currency] of entries) {
        if (!code) {
            continue;
        }

        if (typeof currency === "string") {
            const name = cleanString(currency);

            if (name) {
                currencies[code] = { name };
            }

            continue;
        }

        if (!isObject(currency)) {
            continue;
        }

        const name = cleanString(currency.name);
        const symbol = cleanString(currency.symbol);

        currencies[code] = {
            ...(name ? { name } : {}),
            ...(symbol ? { symbol } : {}),
        };
    }

    return currencies;
}

/**
 * Populacja musi być nieujemną liczbą całkowitą.
 * Kolumna population jest NOT NULL, więc brak danych oznacza 0.
 */
function parsePopulation(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function parseAreaValue(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

/**
 * Powierzchnia może zawierać kilometers, miles, oba pola albo żadnego.
 * Zwraca tylko poprawne pola; gdy nie ma żadnego, zwraca null.
 */
function parseArea(value) {
    if (!isObject(value)) {
        return null;
    }

    const area = {};
    const kilometers = parseAreaValue(value.kilometers);
    const miles = parseAreaValue(value.miles);

    if (kilometers !== null) {
        area.kilometers = kilometers;
    }

    if (miles !== null) {
        area.miles = miles;
    }

    return Object.keys(area).length > 0 ? area : null;
}

/** Odczytuje adres flagi, jeśli API go udostępnia. */
function parseFlagUrl(flag) {
    if (!isObject(flag)) {
        return null;
    }

    const candidate =
    cleanString(flag.url_png) ??
    cleanString(flag.url_svg) ??
    cleanString(flag.png) ??
    cleanString(flag.svg) ??
    cleanString(flag.url);

    if (!candidate) {
        return null;
    }

    try {
        const url = new URL(candidate);

        if (url.protocol === "https:" || url.protocol === "http:") {
            return url.toString();
        }
    } catch {
        // Nieprawidłowy adres flagi.
    }

    return null;
}

/** Jednostki: tylko measurement_system i temperature_scale. */
function parseUnits(value) {
    if (!isObject(value)) {
        return {};
    }

    const units = {};
    const measurementSystem = cleanString(value.measurement_system);
    const temperatureScale = cleanString(value.temperature_scale);

    if (measurementSystem) {
        units.measurement_system = measurementSystem;
    }

    if (temperatureScale) {
        units.temperature_scale = temperatureScale;
    }

    return units;
}

/** Strefy czasowe, np. "UTC-08:00". */
function parseTimezones(value) {
    if (!Array.isArray(value)) {
        return [];
    }

    return [...new Set(value.map(cleanString).filter(Boolean))];
}

// Separatory mogą być spacją, więc nie wolno ich przycinać.
function parseSeparator(value) {
    return typeof value === "string" && value.length > 0 ? value : null;
}

/** Format liczb: separator dziesiętny i tysięcy. */
function parseNumberFormat(value) {
    if (!isObject(value)) {
        return {};
    }

    const format = {};
    const decimal = parseSeparator(value.decimal_separator);
    const thousands = parseSeparator(value.thousands_separator);

    if (decimal) {
        format.decimal_separator = decimal;
    }

    if (thousands) {
        format.thousands_separator = thousands;
    }

    return format;
}

/** Członkostwa w organizacjach: zachowuje tylko wartości logiczne. */
function parseMemberships(value) {
    if (!isObject(value)) {
        return {};
    }

    const memberships = {};

    for (const [name, member] of Object.entries(value)) {
        if (typeof member === "boolean") {
            memberships[name] = member;
        }
    }

    return memberships;
}

/** Strona ruchu drogowego: "left", "right" albo null. */
function parseDrivingSide(cars) {
    const side = isObject(cars)
    ? cleanString(cars.driving_side)?.toLowerCase()
    : null;

    return side === "left" || side === "right" ? side : null;
}

/** Kody alpha_3 sąsiednich państw, bez duplikatów. */
function parseBorders(value) {
    if (!Array.isArray(value)) {
        return [];
    }

    return [
        ...new Set(value.map((code) => normalizeCode(code, 3)).filter(Boolean)),
    ];
}

/**
 * Parsuje i waliduje pojedynczy kraj z REST Countries API v5.
 * Zwrócone klucze odpowiadają kolumnom tabeli countries.
 * Przy nieprawidłowych danych rzuca błąd (nigdy nie zwraca wartości pustej).
 *
 * requireAlpha2: synchronizacja wymaga kodu alpha_2, ale państwa dodawane
 * ręcznie mogą go nie mieć (kolumna cca2 dopuszcza NULL).
 */
function parseCountry(raw, { requireAlpha2 = true } = {}) {
    if (!isObject(raw)) {
        throw new Error("Dane kraju muszą być obiektem.");
    }

    const codes = raw.codes ?? {};
    const names = raw.names ?? {};

    const cca3 = normalizeCode(codes.alpha_3, 3);
    const cca2 = normalizeCode(codes.alpha_2, 2);
    const nameCommon = cleanString(names.common);

    if (!cca3) {
        throw new Error("Nieprawidłowy kod kraju alpha_3.");
    }

    if (!cca2 && requireAlpha2) {
        throw new Error("Nieprawidłowy kod kraju alpha_2.");
    }

    if (!nameCommon) {
        throw new Error("Brak wymaganej nazwy kraju: names.common.");
    }

    return {
        cca3,
        cca2,
        name_common: nameCommon,
        official_name: cleanString(names.official) ?? nameCommon,
        capital: parseCapitals(raw.capitals),
        region: cleanString(raw.region),
        subregion: cleanString(raw.subregion),
        population: parsePopulation(raw.population),
        area: parseArea(raw.area),
        languages: parseLanguages(raw.languages),
        currencies: parseCurrencies(raw.currencies),
        flag_url: parseFlagUrl(raw.flag),
        units: parseUnits(raw.units),
        timezones: parseTimezones(raw.timezones),
        number_format: parseNumberFormat(raw.number_format),
        memberships: parseMemberships(raw.memberships),
        driving_side: parseDrivingSide(raw.cars),
        borders: parseBorders(raw.borders),
    };
}

module.exports = {
    parseCountry,
};
