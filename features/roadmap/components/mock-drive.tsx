"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { drawQuestions, scoreAttempt, type AttemptReport, type QuestionSetVersion } from "../domain/mock-assessment";

/**
 * Roadmap 3.4: a timed mock drive drawn from a versioned question set, then
 * a score report by round and topic with item-level explanations. Weak
 * topics point to the learning path. A mock score never affects a real
 * drive's eligibility.
 */

const QUESTIONS = 10;
const MINUTES = 15;

export function MockDrive({ set, topicToSkill }: { set: QuestionSetVersion; topicToSkill: Record<string, string> }) {
  const [seed, setSeed] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, number | null>>({});
  const [report, setReport] = useState<AttemptReport | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(MINUTES * 60);
  const questions = useMemo(() => (seed === null ? [] : drawQuestions(set, QUESTIONS, seed)), [set, seed]);

  useEffect(() => {
    if (seed === null || report) return;
    if (secondsLeft <= 0) {
      setReport(scoreAttempt(set, questions, answers));
      return;
    }
    const timer = setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [seed, report, secondsLeft, set, questions, answers]);

  if (seed === null) {
    return (
      <section className="card" style={{ display: "grid", gap: 10, maxWidth: 640 }}>
        <h2 className="section-title" style={{ margin: 0 }}>Campus mock drive</h2>
        <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: 0 }}>
          {QUESTIONS} questions across aptitude, technical and coding concepts, drawn from <strong>{set.id} v{set.version}</strong>.
          You have {MINUTES} minutes. You get a report by round and topic, with an explanation for every question.
        </p>
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>Practice only: your score never affects your eligibility for any drive.</p>
        <button type="button" className="btn btn-primary btn-sm" style={{ justifySelf: "start" }} onClick={() => { setSeed(Date.now() % 100000); setAnswers({}); setReport(null); setSecondsLeft(MINUTES * 60); }}>
          Start mock drive
        </button>
      </section>
    );
  }

  if (report) {
    return (
      <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
        <section className="card" style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 40, fontWeight: 500, letterSpacing: "-0.03em" }}>{report.percent}%</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{report.correct} of {report.total} correct · {report.questionSetVersion}</div>
          </div>
          <div style={{ flex: 1, minWidth: 260, display: "grid", gap: 8 }}>
            {report.byRound.map((round) => (
              <div key={round.round} style={{ display: "grid", gridTemplateColumns: "130px 1fr 48px", gap: 8, alignItems: "center", fontSize: 12 }}>
                <span>{round.round}</span>
                <span style={{ height: 8, borderRadius: 4, background: "var(--surface-1)", overflow: "hidden" }}>
                  <span style={{ display: "block", height: "100%", width: `${round.percent}%`, background: round.percent < 60 ? "var(--amber)" : "var(--teal)" }} />
                </span>
                <span>{round.correct}/{round.total}</span>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setSeed(null)}>Try another attempt</button>
        </section>

        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))", alignItems: "start" }}>
          <section className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>By topic</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Topic</th><th>Round</th><th>Score</th></tr></thead>
                <tbody>
                  {report.byTopic.map((topic) => (
                    <tr key={topic.topic}>
                      <td>{topic.topic} {report.weakTopics.includes(topic.topic) && <span className="badge badge-amber" style={{ fontSize: 11 }}>work on this</span>}</td>
                      <td>{topic.round}</td>
                      <td>{topic.correct}/{topic.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {report.weakTopics.length > 0 && (
              <p style={{ fontSize: 13, marginBottom: 0 }}>
                Added to your <Link href="/student-dashboard/learning-path" style={{ color: "var(--accent)" }}>learning path</Link>:{" "}
                {[...new Set(report.weakTopics.map((topic) => topicToSkill[topic] ?? topic))].join(", ")}.
              </p>
            )}
          </section>

          <section className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>Question review</h2>
            <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 10, fontSize: 13 }}>
              {report.items.map((item) => (
                <li key={item.question.id}>
                  <div>{item.question.prompt}</div>
                  <div style={{ color: item.correct ? "var(--teal)" : "var(--red)", fontSize: 12 }}>
                    {item.correct ? "✓ " : "✗ "}
                    {item.chosen === null ? "Not answered" : `You chose: ${item.question.options[item.chosen]}`}
                    {!item.correct && ` · Answer: ${item.question.options[item.question.answerIndex]}`}
                  </div>
                  <div style={{ color: "var(--text-muted)", fontSize: 12 }}>{item.question.explanation}</div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    );
  }

  const answered = Object.values(answers).filter((value) => value !== null && value !== undefined).length;
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", position: "sticky", top: 0, zIndex: 1 }}>
        <span style={{ fontSize: 13 }}>{answered} of {questions.length} answered</span>
        <span style={{ fontSize: 18, fontWeight: 500, color: secondsLeft < 60 ? "var(--red)" : undefined }} aria-live="polite">
          {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
        </span>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setReport(scoreAttempt(set, questions, answers))}>Submit</button>
      </section>
      {questions.map((question, index) => (
        <fieldset key={question.id} className="card mock-q">
          {/* A legend sits on the fieldset's border by default (above the
              card, on the navy); floated, it is drawn inside the card. */}
          <legend className="mock-q-legend">
            <span className="mock-q-num">Q{index + 1}</span>
            <span>{question.round}</span>
            <span aria-hidden>·</span>
            <span>{question.topic}</span>
          </legend>
          <p className="mock-q-prompt">{question.prompt}</p>
          <div className="mock-q-options">
            {question.options.map((option, optionIndex) => {
              const chosen = answers[question.id] === optionIndex;
              return (
                <label key={option} className={`mock-q-option${chosen ? " is-chosen" : ""}`}>
                  <input
                    type="radio"
                    name={question.id}
                    checked={chosen}
                    onChange={() => setAnswers({ ...answers, [question.id]: optionIndex })}
                  />
                  {option}
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
