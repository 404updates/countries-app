//api url
const BASE_URL = "https://api.restcountries.com/countries/v5";
//field for variables used to display information about a country
const FIELDS = [
    "names.common",
"names.official",
"codes.alpha_2",
"codes.alpha_3",
"capitals",
"region",
"subregion",
"population",
"area",
"languages",
"currencies",
"flag",
"units",
"timezones",
"number_format",
"memberships",
"cars",
"borders",
].join(",");
//function for checking initial connection, throws an error if either conditions don't meet
//e.g. timeout, invalid JSON file, etc.
async function fetchWithTimeout(url, timeoutMs = 10000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, {
            signal: controller.signal,
            headers: {
                Accept: "application/json",
                Authorization: `Bearer ${
                    process.env.REST_COUNTRIES_API_KEY || "rc_live_demo"
                }`,
            },
        });

        let body;

        try {
            body = await response.json();
        } catch {
            const error = new Error("REST Countries zwróciło nieprawidłowy JSON.");
            error.status = 502;
            throw error;
        }

        if (!response.ok || body?.errors?.length) {
            const error = new Error(
                body?.errors?.[0]?.message ||
                `REST Countries API zwróciło HTTP ${response.status}.`
            );

            error.status = response.status >= 400 ? response.status : 502;
            throw error;
        }

        return body;
    } catch (error) {
        if (error.name === "AbortError") {
            const timeoutError = new Error(
                "Przekroczono czas oczekiwania na REST Countries API."
            );
            timeoutError.status = 504;
            throw timeoutError;
        }

        throw error;
    } finally {
        clearTimeout(timer);
    }
}

function normalizeCode(code) {
    if (typeof code !== "string" || !/^[a-z]{3}$/i.test(code.trim())) {
        const error = new Error("Kod państwa musi zawierać 3 litery.");
        error.status = 400;
        throw error;
    }

    return code.trim().toUpperCase();
}

function getCountryObjects(body) {
    // Obsługa aktualnego formatu odpowiedzi API.
    if (Array.isArray(body?.data?.objects)) {
        return body.data.objects;
    }

    // Obsługa odpowiedzi, w której data jest bezpośrednio tablicą.
    if (Array.isArray(body?.data)) {
        return body.data;
    }

    // Obsługa odpowiedzi zawierającej bezpośrednio pojedynczy obiekt.
    if (body?.data && typeof body.data === "object") {
        return [body.data];
    }

    return [];
}

async function fetchCountryByCode(code) {
    const normalizedCode = normalizeCode(code);

    const url = new URL(
        `${BASE_URL}/codes.alpha_3/${encodeURIComponent(normalizedCode)}`
    );

    url.searchParams.set("response_fields", FIELDS);

    const body = await fetchWithTimeout(url.toString());
    const countries = getCountryObjects(body);

    // Nie zwracamy bezwarunkowo pierwszego elementu.
    const country = countries.find(
        (item) =>
        item?.codes?.alpha_3?.toUpperCase() === normalizedCode
    );

    if (!country) {
        const error = new Error(
            `Nie znaleziono państwa o kodzie ${normalizedCode} albo API zwróciło niezgodne dane.`
        );
        error.status = 404;
        throw error;
    }

    return country;
}

async function fetchAllCountries() {
    const countries = [];
    let offset = 0;

    for (let page = 0; page < 10; page++) {
        const url = new URL(BASE_URL);
        url.searchParams.set("limit", "100");
        url.searchParams.set("offset", String(offset));
        url.searchParams.set("response_fields", FIELDS);

        const body = await fetchWithTimeout(url.toString());
        const objects = getCountryObjects(body);
        countries.push(...objects);

        if (objects.length < 100) {
            break;
        }

        offset += 100;
    }

    if (countries.length === 0) {
        throw new Error(
            "REST Countries API nie zwróciło listy państw w oczekiwanym formacie."
        );
    }

    return countries;
}

module.exports = {
    fetchAllCountries,
    fetchCountryByCode,
};
