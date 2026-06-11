const BASE = "http://localhost:3030";
const H = { origin: BASE, "content-type": "application/json" };

function cookieFrom(res) {
  const sc = res.headers.getSetCookie?.() ?? [];
  return sc.map((c) => c.split(";")[0]).join("; ");
}

async function main() {
  const hostRes = await fetch(`${BASE}/api/host-session`, { method: "POST" });
  const cookie = cookieFrom(hostRes);
  const C = { ...H, cookie };

  const n1 = (await (await fetch(`${BASE}/api/notes/current`, { headers: { cookie } })).json()).note;
  console.log("current#1:", JSON.stringify(n1));
  const n1b = (await (await fetch(`${BASE}/api/notes/current`, { headers: { cookie } })).json()).note;
  const sameId = n1.id === n1b.id;
  console.log("single-note same id:", sameId ? "YES" : "NO");

  const put = await (
    await fetch(`${BASE}/api/notes/${n1.id}`, {
      method: "PUT",
      headers: C,
      body: JSON.stringify({ baseVersion: 0, content: "待办：买菜" }),
    })
  ).json();
  console.log("after PUT v->", put.note.version, JSON.stringify(put.note.content));

  const ar = await (
    await fetch(`${BASE}/api/notes/${n1.id}/archive`, { method: "POST", headers: C })
  ).json();
  console.log("archive resp:", JSON.stringify(ar));
  const newId = ar.current.id;
  console.log("archive spawns new note:", n1.id !== newId ? "YES" : "NO", `(old=${n1.id} new=${newId})`);

  const cur = (await (await fetch(`${BASE}/api/notes/current`, { headers: { cookie } })).json()).note;
  console.log("current after archive matches new:", cur.id === newId ? "YES" : "NO", "empty:", cur.content === "" ? "YES" : "NO");

  const archives = await (await fetch(`${BASE}/api/note-archives`, { headers: { cookie } })).json();
  console.log("archives count:", archives.items.length, "preview:", archives.items[0]?.contentPreview);

  const createRes = await fetch(`${BASE}/api/notes`, { method: "POST", headers: C, body: "{}" });
  console.log("POST /api/notes (removed) status:", createRes.status);

  const pass =
    sameId &&
    put.note.version === 1 &&
    n1.id !== newId &&
    cur.id === newId &&
    cur.content === "" &&
    archives.items.length === 1 &&
    createRes.status === 404;
  console.log(pass ? "RESULT: PASS" : "RESULT: FAIL");
  process.exit(pass ? 0 : 1);
}
main().catch((e) => { console.error("ERROR", e); process.exit(2); });
