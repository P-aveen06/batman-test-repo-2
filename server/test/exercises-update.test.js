import assert from "node:assert/strict";
import test from "node:test";
import { startApp } from "./support.js";

const exercise = (name, group = "legs", targetReps = 8) => ({ name, group, targetReps });

test("PATCH updates supported fields, archives, restores, and filters", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Orchid Press"));
    const changed = await request("PATCH", `/api/exercises/${created.body.id}`, { name: "Orchid Lift", group: "back", targetReps: 12 });
    assert.deepEqual(changed.body, { id: 1, name: "Orchid Lift", group: "back", targetReps: 12, archived: false });
    await request("PATCH", "/api/exercises/1", { archived: true });
    assert.deepEqual((await request("GET", "/api/exercises")).body, []);
    assert.equal((await request("GET", "/api/exercises?archived=true")).body[0].archived, true);
    await request("PATCH", "/api/exercises/1", { archived: false });
    assert.equal((await request("GET", "/api/exercises")).body[0].archived, false);
});

test("creation and rename reject case-insensitive duplicates including archived names", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Copper Curl"));
    await request("PATCH", `/api/exercises/${created.body.id}`, { archived: true });
    for (const result of [
        await request("POST", "/api/exercises", exercise("copper curl")),
        await request("PATCH", "/api/exercises/2", { name: "COPPER CURL" }),
    ]) {
        assert.equal(result.status, 409);
        assert.equal(result.body.error, "Name already in use");
    }
});

test("invalid and empty PATCH requests do not change the exercise", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Silver Step"));
    for (const body of [{ targetReps: 0 }, { group: "shoulders" }, { name: " " }, { archived: "true" }, {}]) {
        const result = await request("PATCH", `/api/exercises/${created.body.id}`, body);
        assert.equal(result.status, 400);
        assert.ok(result.body.error);
    }
    assert.deepEqual((await request("GET", `/api/exercises/${created.body.id}`)).body, created.body);
});

test("PATCH for a missing exercise returns 404", async (t) => {
    const request = await startApp(t);
    const result = await request("PATCH", "/api/exercises/999999", { name: "Amber Row" });
    assert.equal(result.status, 404);
    assert.ok(result.body.error);
});
