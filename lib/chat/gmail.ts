const previousJobSearch =
  '-from:me {application interview recruiter hiring "next steps" "your candidacy" "your resume" "job offer" "thank you for applying"}';
const jobSearch =
  '-from:me -category:promotions -category:social -subject:"job alert" -subject:newsletter {"your application" "application received" "application for" "thank you for applying" "thanks for applying" "schedule an interview" "interview invitation" "interview request" "your candidacy" "your resume" "your profile" "job offer" "next round" "your interview"}';
export function currentSearch(query: string) {
  return query.replace(previousJobSearch, jobSearch);
}

export function gmailSearch(text: string) {
  const words = text.replace(/\S+@\S+/g, " ");
  if (
    !/\b(gmail|inbox|e-?mails?|mails?)\b/i.test(words) ||
    !/\b(connect|check|see|find|read|search|fetch|show|look|list|open|scan|pull|got|received|any|latest|recent|unread)\b/i.test(
      words,
    ) ||
    /\b(disconnect|don't|never|do not|send|draft|compose|delete)\b/i.test(words)
  )
    return;
  const jobs =
    /\b(job[s]?|applications?|applied|interviews?|recruiters?|hiring|founders?)\b/i.test(
      words,
    );
  const sender = text.match(/\bfrom\s+([\w.+-]+@[\w.-]+\.[a-z]+)\b/i)?.[1];
  const topic = text.match(/\b(?:about|regarding)\s+(.+?)\s*[?.!]*$/i)?.[1];
  const query =
    [
      sender ? "from:" + sender : "",
      /\bunread\b/i.test(words) ? "is:unread" : "",
      jobs ? jobSearch : topic,
    ]
      .filter(Boolean)
      .join(" ") || "in:inbox";
  return {
    reply: jobs
      ? "I can search Gmail for application updates, interview invitations and recruiter replies."
      : "I can search your Gmail. Review the search terms below.",
    gmailQuery: query,
  };
}
