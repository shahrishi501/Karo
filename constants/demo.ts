export const example =
  "Kal office jaana hai, follow up with Samkit, complete my LOR draft, study AI for an hour and go to the gym. Also, I haven't contacted the café owner yet.";
export const sample = (day: string) =>
  [
    { title: "Morning workout", start: 420, minutes: 45, done: true },
    { title: "Design standup", start: 570, minutes: 30 },
    {
      title: "Follow up with Samkit",
      start: 660,
      minutes: 15,
      draft:
        "Hi Samkit, just checking in on our last conversation. Do you have any updates or a good time to catch up this week?",
    },
    { title: "Finish LOR draft", start: 840, minutes: 60 },
    {
      title: "Contact café owner",
      start: 990,
      minutes: 15,
      draft:
        "Hi, I’d love to discuss a possible collaboration with your café. Would you have 15 minutes for a call this week?",
    },
    { title: "Study AI engineering", start: 1140, minutes: 60 },
  ].map((t, i) => ({ ...t, day, id: "demo" + i }));
