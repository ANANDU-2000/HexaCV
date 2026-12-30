/** Stands in for OpenRouter in end-to-end tests. Nothing here reaches a real model. */
export const aiCalls: string[] = [];

/** Answers like OpenRouter would, using only facts from the CV it is given. */
export function modelAnswer(body: { messages: Array<{ content: string }>; response_format?: { json_schema?: { name: string } } }) {
  const name = body.response_format?.json_schema?.name ?? "email_body";
  aiCalls.push(name);
  const user = String(body.messages.at(-1)?.content ?? "");
  let content: string;
  if (name === "application_draft") {
    const resume = JSON.parse(user.slice(user.indexOf("RESUME\n") + 7, user.indexOf("\n\nLISTING")));
    content = JSON.stringify({
      summary: resume.summary,
      experiences: resume.experiences.map((e: { id: string; bullets: string[] }) => ({ id: e.id, bullets: e.bullets })),
      projects: resume.projects.map((p: { id: string; description: string }) => ({ id: p.id, description: p.description })),
      answers: [],
    });
  } else if (name === "cover_letter_generator") {
    content = JSON.stringify({
      greeting: "Dear Hiring Manager,",
      subject: "Application for React Developer",
      opening: "I am applying for the React Developer role.",
      bodyParagraphs: ["At Zenith Labs I built React components for a customer dashboard as an intern."],
      closing: "I would be glad to talk about the work and answer any questions.",
      signoff: "Regards, Meera Das",
      evidenceUsed: ["Built React components for a customer dashboard"],
      warnings: [],
    });
  } else if (String(body.messages[0]?.content).includes("You plan study")) {
    const { missingSkills } = JSON.parse(user);
    const step = { skill: missingSkills[0].skill, title: "Practise it", detail: "Build something small." };
    content = JSON.stringify({ day30: [step], day60: [step], day90: [step] });
  } else if (String(body.messages[0]?.content).includes("different interview questions")) {
    content = JSON.stringify({ questions: [1, 2, 3, 4, 5].map(n => `Tell me about React question ${n}.`) });
  } else if (String(body.messages[0]?.content).includes("practice feedback")) {
    content = JSON.stringify({ rating: 4, strengths: ["Clear"], improvements: ["Add an example"], outline: "Situation, action, result." });
  } else if (name === "cv_review") {
    content = JSON.stringify({ findings: [], questions: [] });
  } else {
    content =
      "I'm applying for the React Developer role. As a frontend intern at Zenith Labs I built React components for a customer dashboard. " +
      "I also built TaskBoard, a task tracker in React and Node.js.";
  }
  return new Response(
    JSON.stringify({
      choices: [{ message: { role: "assistant", content } }],
      model: "deepseek/deepseek-v4.1-flash",
      usage: { prompt_tokens: 1500, completion_tokens: 300, total_tokens: 1800, cost: 0.0006 },
    }),
    { status: 200, headers: { "content-type": "application/json" } }
  );
}
