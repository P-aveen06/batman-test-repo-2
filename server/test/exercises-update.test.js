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

test("undo restores only the values before the latest actual change", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Undo Press"));
    await request("PATCH", `/api/exercises/${created.body.id}`, { name: "Changed Press", group: "back", targetReps: 10 });
    await request("PATCH", `/api/exercises/${created.body.id}`, { targetReps: 12 });
    const undone = await request("POST", `/api/exercises/${created.body.id}/undo`);
    assert.equal(undone.status, 200);
    assert.deepEqual(undone.body, { ...created.body, name: "Changed Press", group: "back", targetReps: 10 });
});

test("undo is unavailable until a change and is consumed after one restore", async (t) => {
    const request = await startApp(t);
    const created = await request("POST", "/api/exercises", exercise("Undo Once"));
    const unavailable = await request("POST", `/api/exercises/${created.body.id}/undo`);
    assert.equal(unavailable.status, 409);
    assert.equal(unavailable.body.error, "Nothing to undo");
    await request("PATCH", `/api/exercises/${created.body.id}`, { targetReps: 9 });
    assert.equal((await request("POST", `/api/exercises/${created.body.id}/undo`)).status, 200);
    const second = await request("POST", `/api/exercises/${created.body.id}/undo`);
    assert.equal(second.status, 409);
    assert.equal(second.body.error, "Nothing to undo");
});

test("name conflict leaves undo snapshot intact for later restore", async (t) => {
    const request = await startApp(t);
    const target = await request("POST", "/api/exercises", exercise("Saved Name"));
    const owner = await request("POST", "/api/exercises", exercise("Owner", "chest", 10));
    await request("PATCH", `/api/exercises/${target.body.id}`, { name: "Changed Name" });
    await request("PATCH", `/api/exercises/${owner.body.id}`, { name: "Saved Name" });
    const conflict = await request("POST", `/api/exercises/${target.body.id}/undo`);
    assert.equal(conflict.status, 409);
    assert.ok(conflict.body.error);
    assert.equal((await request("GET", `/api/exercises/${target.body.id}`)).body.name, "Changed Name");
    assert.equal((await request("GET", `/api/exercises/${owner.body.id}`)).body.name, "Saved Name");
    await request("PATCH", `/api/exercises/${owner.body.id}`, { name: "Freed Name" });
    assert.deepEqual((await request("POST", `/api/exercises/${target.body.id}/undo`)).body, target.body);
});

test("undo for a missing exercise returns 404", async (t) => {
    const request = await startApp(t);
    const result = await request("POST", "/api/exercises/not-an-id/undo");
    assert.equal(result.status, 404);
    assert.ok(result.body.error);
});

test("PATCH for a missing exercise returns 404", async (t) => {
    const request = await startApp(t);
    const result = await request("PATCH", "/api/exercises/999999", { name: "Amber Row" });
    assert.equal(result.status, 404);
    assert.ok(result.body.error);
});
