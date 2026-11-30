const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  try {
    const p = await b.newPage({ timezoneId: "Asia/Tokyo" });
    p.setDefaultTimeout(8000);
    p.on("dialog", (d) => d.accept());
    await p.goto(process.env.BASE_URL || "http://127.0.0.1:3000");
    await p.waitForFunction(
      () => document.querySelector("#meeting-preview-textarea").value,
    );
    const dates = await p.evaluate(async () => {
      const date = document.querySelector("#meeting-date-input").value;
      const today = date.replaceAll("-", "/");
      const d = new Date(date + "T12:00:00");
      d.setDate(d.getDate() - 1);
      const prev = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("/");
      const db = await new Promise((r) => {
        const q = indexedDB.open("PersonalMorningMeetingOrganizerDB");
        q.onsuccess = () => r(q.result);
      });
      await new Promise((r, j) => {
        const tx = db.transaction(
          ["projects", "tasks", "dailyMeetings"],
          "readwrite",
        );
        tx.objectStore("projects").put({ id: "p", name: "検証案件" });
        tx.objectStore("tasks").put({
          id: "t",
          projectId: "p",
          title: "除外検証",
          status: "未着手",
          createdDate: today,
          scheduledDate: today,
          performedDate: "",
          completedDate: "",
          assignee: "担当",
        });
        tx.objectStore("dailyMeetings").put({
          date: today,
          taskIds: ["t"],
          generatedText: "auto",
          editedText: "本日の保存済み編集",
        });
        tx.objectStore("dailyMeetings").put({
          date: prev,
          taskIds: [],
          generatedText: "auto",
          editedText: "前日の保存済み編集",
        });
        tx.oncomplete = r;
        tx.onerror = j;
      });
      db.close();
      return { today, prev };
    });
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("#meeting-preview-textarea").value,
    );
    assert.equal(
      await p.locator("#meeting-preview-textarea").inputValue(),
      "本日の保存済み編集",
    );
    await p.locator("#btn-regenerate-preview").click();
    await p.locator('[data-remove-task-from-day="t"]').click();
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll(".toast")).some((e) =>
        e.textContent.includes("当日の表示対象から除外しました"),
      ),
    );
    assert.equal(await p.locator('[data-remove-task-from-day="t"]').count(), 0);
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("#meeting-preview-textarea").value,
    );
    assert.equal(await p.locator('[data-remove-task-from-day="t"]').count(), 0);
    const storedTask = await p.evaluate(async () => {
      const db = await new Promise((r) => {
        const q = indexedDB.open("PersonalMorningMeetingOrganizerDB");
        q.onsuccess = () => r(q.result);
      });
      return await new Promise((r) => {
        const q = db.transaction("tasks").objectStore("tasks").get("t");
        q.onsuccess = () => r(q.result);
      });
    });
    assert.equal(storedTask.createdDate, dates.today);
    assert.equal(storedTask.scheduledDate, dates.today);
    await p.locator("#btn-save-meeting").click();
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll(".toast")).some((e) =>
        e.textContent.includes("保存しました"),
      ),
    );
    await p.locator("#btn-carryover").click();
    await p.waitForFunction(() =>
      document
        .querySelector("#carryover-result")
        .textContent.includes("引き継ぎ完了"),
    );
    assert.equal(await p.locator('[data-remove-task-from-day="t"]').count(), 0);
    await p.locator("#btn-pick-existing-task").click();
    await p.locator('[data-pick-task-id="t"]').click();
    await p.waitForFunction(() =>
      document.querySelector('[data-remove-task-from-day="t"]'),
    );
    await p.locator('[data-close-modal="modal-pick-task"]').first().click();
    await p.locator("#meeting-preview-textarea").fill("本日の未保存編集");
    await p.locator('[data-target="view-search"]').click();
    await p.locator('[data-open-meeting-date="' + dates.prev + '"]').click();
    assert.equal(
      await p.locator("#meeting-date-input").inputValue(),
      dates.prev.replaceAll("/", "-"),
    );
    assert.equal(
      await p.locator("#meeting-preview-textarea").inputValue(),
      "前日の保存済み編集",
    );
    await p.locator("#btn-save-meeting").click();
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll(".toast")).some((e) =>
        e.textContent.includes("保存しました"),
      ),
    );
    await p.reload();
    await p.waitForFunction(
      () => document.querySelector("#meeting-preview-textarea").value,
    );
    await p.locator("#btn-prev-day").click();
    assert.equal(
      await p.locator("#meeting-preview-textarea").inputValue(),
      "前日の保存済み編集",
    );
    console.log(
      "PASS: reload restoration, history date switch, exclusion persistence, unchanged task dates, save/carryover exclusion, explicit re-add",
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
