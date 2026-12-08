// Run with Node 22+ and a dedicated Chrome debug port: node tests/check.cjs PORT
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");

async function check() {
  const base = "http://127.0.0.1:" + Number(process.argv[2]);
  const target = await (await fetch(base + "/json/new?about:blank", { method: "PUT" })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  await once(socket, "open");
  async function send(method, params) {
    socket.send(JSON.stringify({ id: ++id, method, params }));
    for (;;) {
      const [event] = await once(socket, "message");
      const reply = JSON.parse(event.data);
      if (reply.id === id) {
        assert.ok(!reply.error, JSON.stringify(reply.error));
        return reply.result;
      }
    }
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    assert.ok(!result.exceptionDetails, result.exceptionDetails?.exception?.description);
    return result.result.value;
  }
  try {
    await send("Page.navigate", { url: pathToFileURL(resolve(__dirname, "../index.html")).href });
    for (let i = 0; i < 50 && !await evaluate("typeof deck !== 'undefined' && deck?.length === 10"); i++) {
      await new Promise(done => setTimeout(done, 100));
    }
    assert.equal(await evaluate("new Set(deck).size"), 10);
    assert.equal(await evaluate("new Set(abilities.map(a => a.key)).size"), await evaluate("abilities.length"));
    await evaluate("play.click()");
    await new Promise(done => setTimeout(done, 350));
    assert.ok(await evaluate("!audio.paused && audio.currentTime > 0"));
    assert.ok(await evaluate("play.click(); audio.paused"));
    assert.ok(await evaluate("byId('mute').click(); audio.muted"));
    assert.ok(await evaluate("byId('mute').click(); !audio.muted"));
    for (let i = 0; i < 10; i++) {
      assert.ok(await evaluate("suggestions.hidden && suggestions.children.length === 0"));
      if (i % 2 === 0) {
        await evaluate("guess.value = deck[round].name.slice(0, 4); guess.dispatchEvent(new Event('input'));");
        assert.ok(await evaluate("!suggestions.hidden && suggestions.children.length > 0"));
        await evaluate("Array.from(suggestions.children).find(b => b.dataset.key === deck[round].key).click()");
        assert.ok(await evaluate("guess.disabled && !reveal.hidden && reveal.classList.contains('correct')"));
      } else if (i === 1) {
        await evaluate("skipBtn.click()");
        assert.ok(await evaluate("guess.disabled && !reveal.hidden && reveal.classList.contains('wrong')"));
      } else {
        await evaluate("guess.value = abilities.find(a => a !== deck[round]).name; answerForm.requestSubmit();");
        assert.ok(await evaluate("guess.disabled && !reveal.hidden && reveal.classList.contains('wrong')"));
      }
      await evaluate("next.click()");
    }
    assert.ok(await evaluate("!byId('finish').hidden && byId('result').textContent === '5 из 10'"));
    assert.ok(await evaluate("byId('again').click(); round === 0 && score === 0 && !answered"));
    await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 780, mobile: true, deviceScaleFactor: 1 });
    assert.ok(await evaluate("document.documentElement.scrollWidth <= innerWidth"));
    console.log("Audio playback, pause, mute, 10 rounds, score, replay and mobile width passed.");
  } finally {
    socket.close();
    await fetch(base + "/json/close/" + target.id);
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
