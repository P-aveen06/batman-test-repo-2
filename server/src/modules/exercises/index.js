import { notFound } from "../../shared/errors.js";
import { readChoice, readId, readText, readWholeNumber } from "../../shared/validation.js";

export const tables = `
    CREATE TABLE IF NOT EXISTS exercises (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        "group" TEXT NOT NULL,
        targetReps INTEGER NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0
    )
`;

export function routes(api, db) {
    api.get("/exercises", (_request, response) => {
        const exercises = db.prepare(`
            SELECT id, name, "group", targetReps, archived
            FROM exercises
            ORDER BY name COLLATE NOCASE
        `).all().map((exercise) => ({ ...exercise, archived: Boolean(exercise.archived) }));
        response.json(exercises);
    });

    api.get("/exercises/:id", (request, response) => {
        const id = readId(request.params, "id");
        const row = db.prepare(`
            SELECT id, name, "group", targetReps, archived
            FROM exercises WHERE id = ?
        `).get(id);
        if (!row) {
            throw notFound("Exercise not found");
        }
        response.json({ ...row, archived: Boolean(row.archived) });
    });

    api.post("/exercises", (request, response) => {
        const name = readText(request.body, "name");
        const group = readChoice(request.body, "group", ["chest", "back", "legs", "arms", "core"]);
        const targetReps = readWholeNumber(request.body, "targetReps", { min: 1, max: 100 });
        const result = db.prepare(`
            INSERT INTO exercises (name, "group", targetReps) VALUES (?, ?, ?)
        `).run(name, group, targetReps);
        response.status(201).json({
            id: Number(result.lastInsertRowid), name, group, targetReps, archived: false,
        });
    });
}
