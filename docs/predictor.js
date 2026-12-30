
const $ = id => document.getElementById(id);
const result = $("result");
let animationRun = 0;
// Change these limits to match your university's grading scale.
const GRADES = [[80, "A", "Outstanding", "#15803d"], [70, "B", "Very good", "#2563eb"], [60, "C", "Good, with room to grow", "#a16207"], [50, "D", "Needs more work", "#c2410c"], [0, "F", "At risk: act now", "#b91c1c"]];

function report(total, parts, habits) {
  const [, letter, verdict, color] = GRADES.find(g => total >= g[0]);
  $("grade").textContent = "Grade " + letter;
  $("verdict").textContent = verdict;
  $("verdict").style.color = "var(--text)";
  $("ring").style.setProperty("--c", color);
  const run = ++animationRun;
  const start = performance.now();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { $("ring").style.setProperty("--p", total); } else {
  const step = now => {
    if (run !== animationRun) return;
    const t = Math.min(1, (now - start) / 900);
    $("ring").style.setProperty("--p", total * t);
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step); }

  $("bars").innerHTML = parts.length ? "<h2>Where you stand</h2>" + parts.map(([name, got, max]) =>
    `<div class="row"><span>${name}</span><span>${got} / ${max} (${Math.round(got / max * 100)}%)</span></div><div class="bar"><i data-w="${got / max * 100}"></i></div>`).join("") : "";
  setTimeout(() => $("bars").querySelectorAll("i").forEach(b => b.style.width = b.dataset.w + "%"), 50);

  const tips = [];
  if (parts.length) {
    const sorted = [...parts].sort((a, b) => a[1] / a[2] - b[1] / b[2]);
    const low = sorted[0], high = sorted[sorted.length - 1];
    if (low[1] / low[2] === high[1] / high[2]) tips.push("Your parts are evenly balanced.");
    else tips.push(`Strongest: ${high[0]}. Weakest: ${low[0]}, so start your revision there.`);
  }
  if (habits.studytime < 3) tips.push("Try a fixed daily study slot to get past 5 hours a week.");
  if (habits.failures > 0) tips.push("Revisit the topics from courses you did not pass, and ask a teacher for help early.");
  tips.push(total >= 80 ? "Keep it up: teaching a classmate is a good way to lock in what you know." : "Practise past papers under time limits, then review every mistake.");
  $("advice").innerHTML = "<h2>Your study plan</h2>" + tips.map(t => `<div class="tip">${t}</div>`).join("");

  $("coach").innerHTML = coach(letter);


}

const PLANS = {
  A: { hours: "2 to 3", goal: "Hold your lead and go deeper.", how: ["Solve harder questions and past papers.", "Explain topics to classmates without looking at notes."] },
  B: { hours: "3", goal: "Turn good into excellent.", how: ["Find the topics where you lose marks and fix two each week.", "Do one timed past paper every week."] },
  C: { hours: "3 to 4", goal: "Make your basics solid.", how: ["Make short notes for each chapter in your own words.", "Close the book and recall, then check what you missed."] },
  D: { hours: "3 to 4", goal: "Secure the most common topics first.", how: ["Ask your teacher which topics matter most.", "Work through solved examples, then redo them alone."] },
  F: { hours: "3 to 4", goal: "Restart with small, steady steps.", how: ["Meet your teacher this week and ask for help.", "Take one small topic a day and practise it until you can do it alone."] }
};

function coach(letter) {
  const plan = PLANS[letter];
  const list = items => "<ul>" + items.map(t => `<li>${t}</li>`).join("") + "</ul>";
  return `<h2>How to study</h2><div class="tip"><strong>${plan.goal}</strong>${list([...plan.how,
      "Study in 45 minute blocks with 10 minute breaks, phone in another room.",
      "Revise each topic again after 1 day, 1 week and 1 month."])}</div>
    <h2>How much</h2><div class="tip">About <strong>${plan.hours} focused hours a day</strong> outside class, with one lighter day each week.</div>
    <h2>Sample daily routine</h2><div class="tip">${list([
      "Morning: wake at a fixed time, 30 minutes of revision, breakfast.",
      "Day: attend classes, sit near the front, write down questions.",
      "Afternoon: rest, a meal and some exercise.",
      "Evening: your main study blocks, hardest subject first.",
      "Night: 15 minute recap, plan tomorrow, sleep 7 to 9 hours."])}Move the times to suit your classes and prayers.</div>
    <h2>Road to the gold medal 🥇</h2><div class="tip">${list([
      "Read your university's gold medal rules: required CGPA, repeat courses and time limit.",
      "Aim high in every course and every semester, because CGPA adds up from the start.",
      "Collect easy marks: attendance, assignments, quizzes and presentations.",
      "Start exam revision at least 3 weeks early.",
      "Check marked papers and learn what each teacher expects."])}A medal usually goes to the top of the class, so no plan can guarantee it.</div>`;
}

function targets(earned) {
  return "<h2>Target planner: marks needed in Final</h2>" + GRADES.slice(0, -1).map(([min, letter]) => {
    const need = Math.max(0, min - earned);
    return `<div class="row"><span>For grade ${letter} (${min}+)</span><strong>${need > 50 ? "Not possible now" : need + " / 50"}</strong></div>`;
  }).join("");
}
fetch("model.json").then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(models => {
  $("go").disabled = false;
  $("go").textContent = "Generate prediction"; $("model-status").textContent = "Model ready"; $("model-status").classList.add("ready");
  $("form").addEventListener("input", e => { result.hidden = true; $("empty-result").hidden = false; ["mids", "final"].forEach(k => $(k).setCustomValidity("")); });
  $("form").addEventListener("submit", e => {
    e.preventDefault();
    const s = $("sessional").value, m = $("mids").value, f = $("final").value;
    const fail = (id, text) => { $(id).setCustomValidity(text); $(id).reportValidity(); };
    if ((s === "") !== (m === "")) return fail("mids", "Enter both Sessional and Mids marks.");
    if (f !== "" && s === "") return fail("final", "Enter Sessional and Mids marks too.");
    let title, score, detail, total, parts = [], planner = "";
    const habits = { studytime: Number($("studytime").value), failures: Number($("failures").value) };
    if (f !== "") {
      title = "Your total";
      total = Number(s) + Number(m) + Number(f);
      parts = [["Sessional", Number(s), 25], ["Mids", Number(m), 25], ["Final", Number(f), 50]];
      score = total + " / 100";
      detail = "Added from your marks. This is not a prediction.";
    } else {
      const record = {};
      ["studytime", "failures", "traveltime"].forEach(k => record[k] = Number($(k).value));
      ["higher", "internet", "schoolsup", "famsup", "paid", "activities", "nursery"].forEach(k => record[k] = $(k).checked ? "yes" : "no");
      if (s === "") {
        title = "Predicted result";
        total = Math.round(predictGrade(models.early, record) * 5);
        score = total + " / 100";
        detail = "Without marks this is a very rough estimate.";
      } else {
        record.G1 = Number(s) * 20 / 25;
        record.G2 = Number(m) * 20 / 25;
        const guess = predictGrade(models.late, record) * 5;
        const exam = Math.min(50, Math.max(0, guess - Number(s) - Number(m)));
        total = Math.round(Number(s) + Number(m) + exam);
        parts = [["Sessional", Number(s), 25], ["Mids", Number(m), 25]];
        planner = targets(Number(s) + Number(m));
        title = "Predicted Final marks";
        score = Math.round(exam) + " / 50";
        detail = "Expected total: about " + total + " / 100. The grade below is based on this estimate.";
      }
      detail += " The model learned from a different grading system, so treat this as a guess.";
    }
    $("title").textContent = title;
    $("score").textContent = score;
    $("detail").textContent = detail;
    $("targets").innerHTML = planner;
    result.hidden = false; $("empty-result").hidden = true;
    report(total, parts, habits);
    if (window.innerWidth < 850) result.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
  });
}).catch(() => { $("go").textContent = "Could not load model. Refresh the page."; $("model-status").textContent = "Model unavailable"; });

$("form").addEventListener("reset", () => { result.hidden = true; $("empty-result").hidden = false; ["mids", "final"].forEach(k => $(k).setCustomValidity("")); });
