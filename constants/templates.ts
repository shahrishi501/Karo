export const templates = [
  {
    key: "study",
    group: "Study",
    title: "Exam prep",
    prompt:
      "Plan two hours of revision tonight. Split it between practice questions, a short break and reviewing my mistakes.",
  },
  {
    key: "meeting",
    group: "Work",
    title: "Meeting follow-up",
    prompt:
      "Draft a follow-up to Priya after our design review. Ask for feedback on the new homepage by Friday and schedule time to check her reply.",
  },
  {
    key: "errands",
    group: "Personal",
    title: "Saturday errands",
    prompt:
      "On Saturday morning, plan a trip to the bank, a grocery run and a courier pickup. Leave time for travel between stops.",
  },
  {
    key: "focus",
    group: "Work",
    title: "Deep work block",
    prompt:
      "Find 90 minutes tomorrow morning to finish my project proposal. Start with the outline and leave 15 minutes for a final read.",
  },
  {
    key: "application",
    group: "Study",
    title: "College application",
    prompt:
      "I keep putting off my college application. Give me a five-minute first step, then schedule my essay outline and a request for a recommendation.",
  },
  {
    key: "home",
    group: "Personal",
    title: "Evening reset",
    prompt:
      "Aaj shaam 7 baje walk pe jaana hai, dinner banana hai aur kal ka bag pack karna hai. Keep everything before 10 pm.",
  },
  {
    key: "update",
    group: "Work",
    title: "Weekly update",
    prompt:
      "Draft a Friday update for my team. The prototype is ready, testing starts Monday and we need feedback on the signup flow.",
  },
  {
    key: "reading",
    group: "Study",
    title: "Reading session",
    prompt:
      "Block 45 minutes after lunch to read a chapter, write three takeaways and make flashcards.",
  },
  {
    key: "trip",
    group: "Personal",
    title: "Weekend getaway",
    prompt:
      "Before my train on Friday evening, schedule time to check my ticket, pack a small bag and download an offline map.",
  },
];

// Only expand explicit requests for a named starter. The examples remain editable.
export function quickTemplate(text: string) {
  const q = text.toLowerCase().replace(/[-‑–]/g, " ").trim();
  if (
    /\b(?:don['’]t|do not|never|delete|remember|forget|explain|what is|remind)\b/.test(
      q,
    )
  )
    return;
  return templates.find((t) => {
    const title = t.title.toLowerCase().replace(/-/g, " ");
    return (
      q === title ||
      (q.includes(title) &&
        /\b(?:template|use|apply|start|generate|make|build|create|plan)\b/.test(
          q,
        ))
    );
  });
}
