import { badRequest } from "../../shared/errors.js";

function readQueryWholeNumber(query, field, min, max) {
    const text = query[field];
    if (typeof text !== "string" || !/^\d+$/.test(text)) {
        throw badRequest(`${field} must be a whole number`);
    }
    const value = Number(text);
    if (!Number.isSafeInteger(value) || value < min || value > max) {
        throw badRequest(`${field} must be between ${min} and ${max}`);
    }
    return value;
}

export function routes(api) {
    api.get("/one-rep-max", (request, response) => {
        const grams = readQueryWholeNumber(request.query, "grams", 1, 1000000);
        const reps = readQueryWholeNumber(request.query, "reps", 1, 12);
        const maximum = reps === 1 ? grams : Math.round(grams * (1 + reps / 30));
        response.json({
            grams: maximum,
            percentages: [90, 80, 70, 60].map((percent) => ({
                percent,
                grams: Math.round(maximum * percent / 100),
            })),
        });
    });
}
