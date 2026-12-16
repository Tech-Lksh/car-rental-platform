
const { test, before, after } = require("node:test");
const assert = require("node:assert");
const app = require("../app");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);

  await new Promise(resolve => {
    server.once("listening", resolve);
  });

  baseUrl = `http://localhost:${server.address().port}`;
});

after(() => {
  server.close();
});

test("Homepage API should work", async () => {
  const response = await fetch(baseUrl);

  assert.strictEqual(response.status, 200);

  const data = await response.json();

 assert.strictEqual(data.status, "success");
});

test("Health API should return healthy", async () => {
  const response = await fetch(`${baseUrl}/health`);

  assert.strictEqual(response.status, 200);

  const data = await response.json();

  assert.strictEqual(data.status, "healthy");
});
