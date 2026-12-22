import { conflict, notFound, badRequest } from "../../shared/errors.js";
import { readChanges, readChoice, readId, readText, readWholeNumber } from "../../shared/validation.js";

const GROUPS = ["legs", "back", "chest", "arms", "core"];

export const tables = `
    CREATE TABLE IF NOT EXISTS exercises (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        "group" TEXT NOT NULL,
        targetReps INTEGER NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS exercise_undo (
        exerciseId INTEGER PRIMARY KEY REFERENCES exercises(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        "group" TEXT NOT NULL,
        targetReps INTEGER NOT NULL,
        archived INTEGER NOT NULL
    )
`;

function assertNameAvailable(db, name, excludingId) {
    const row = db.prepare(`SELECT id FROM exercises WHERE name = ? COLLATE NOCASE`).get(name);
    if (row && Number(row.id) !== excludingId) throw conflict("Name already in use");
}

function escapeCsv(value) {
    const text = String(value);
    return /[,"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function routes(api, db) {
    api.post("/exercises", (request, response) => {
        const name = readText(request.body, "name");
        const group = readChoice(request.body, "group", GROUPS);
        const targetReps = readWholeNumber(request.body, "targetReps", { min: 1, max: 100 });
        assertNameAvailable(db, name);
        const result = db.prepare(`
            INSERT INTO exercises (name, "group", targetReps) VALUES (?, ?, ?)
        `).run(name, group, targetReps);
        response.status(201).json({ id: Number(result.lastInsertRowid), name, group, targetReps, archived: false });
    });

    api.get("/exercises", (request, response) => {
        const archived = request.query.archived === "true";
        const exercises = db.prepare(`
            SELECT id, name, "group", targetReps, archived FROM exercises
            WHERE archived = ? ORDER BY name COLLATE NOCASE
        `).all(Number(archived)).map((row) => ({ ...row, id: Number(row.id), archived: Boolean(row.archived) }));
        response.json(exercises);
    });

    api.patch("/exercises/:id", (request, response) => {
        const id = readId(request.params, "id");
        const changes = readChanges(request.body, {
            name: readText,
            group: (body, field) => readChoice(body, field, GROUPS),
            targetReps: (body, field) => readWholeNumber(body, field, { min: 1, max: 100 }),
            archived: (body, field) => {
                const value = request.body?.[field];
                if (typeof value !== "boolean") throw badRequest("archived must be a boolean");
                return Number(value);
            },
        });
        if (Object.keys(changes).length === 0) throw badRequest("At least one field is required");
        if (changes.name !== undefined) assertNameAvailable(db, changes.name, id);
        const current = db.prepare("SELECT * FROM exercises WHERE id = ?").get(id);
        if (!current) throw notFound("Exercise not found");
        const columns = { name: "name", group: '"group"', targetReps: "targetReps", archived: "archived" };
        const entries = Object.entries(changes).filter(([field, value]) => current[columns[field]] !== value);
        if (entries.length > 0) {
            db.prepare(`INSERT OR REPLACE INTO exercise_undo (exerciseId, name, "group", targetReps, archived) VALUES (?, ?, ?, ?, ?)`)
                .run(id, current.name, current.group, current.targetReps, current.archived);
            const assignments = entries.map(([field]) => `${columns[field]} = ?`).join(", ");
            db.prepare(`UPDATE exercises SET ${assignments} WHERE id = ?`).run(...entries.map(([, value]) => value), id);
        }
        const row = db.prepare("SELECT * FROM exercises WHERE id = ?").get(id);
        response.json({ ...row, id: Number(row.id), archived: Boolean(row.archived) });
    });

    api.post("/exercises/:id/undo", (request, response) => {
        const id = readId(request.params, "id");
        const current = db.prepare("SELECT id FROM exercises WHERE id = ?").get(id);
        if (!current) throw notFound("Exercise not found");
        const previous = db.prepare("SELECT * FROM exercise_undo WHERE exerciseId = ?").get(id);
        if (!previous) throw conflict("Nothing to undo");
        assertNameAvailable(db, previous.name, id);
        db.prepare('UPDATE exercises SET name = ?, "group" = ?, targetReps = ?, archived = ? WHERE id = ?')
            .run(previous.name, previous.group, previous.targetReps, previous.archived, id);
        db.prepare("DELETE FROM exercise_undo WHERE exerciseId = ?").run(id);
        const row = db.prepare("SELECT * FROM exercises WHERE id = ?").get(id);
        response.json({ ...row, id: Number(row.id), archived: Boolean(row.archived) });
    });

    api.get("/exercises.csv", (_request, response) => {
        const rows = db.prepare(`
            SELECT name, "group", targetReps FROM exercises
            WHERE archived = 0 ORDER BY name COLLATE NOCASE
        `).all();
        const csv = ["name,group,targetReps", ...rows.map((row) => [row.name, row.group, row.targetReps].map(escapeCsv).join(","))].join("\n") + "\n";
        response.type("text/csv").send(csv);
    });

    api.get("/exercises/:id", (request, response) => {
        const id = readId(request.params, "id");
        const row = db.prepare(`
            SELECT id, name, "group", targetReps, archived FROM exercises WHERE id = ?
        `).get(id);
        if (!row) {
            throw notFound("Exercise not found");
        }
        response.json({ ...row, id: Number(row.id), archived: Boolean(row.archived) });
    });
}
