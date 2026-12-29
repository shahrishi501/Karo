import { Mic, Headphones, CloudCheck, Smartphone, Plus } from "lucide-react";
const features = [
  {
    Icon: Mic,
    title: "Speak in your language",
    body: "Dictate tasks in English, Hindi or Marathi on supported browsers. Genie detects the language as you speak.",
  },
  {
    Icon: Headphones,
    title: "Listen to your day",
    body: "Play the daily brief to hear what’s left, when it starts and how many drafts are ready for review.",
  },
  {
    Icon: CloudCheck,
    title: "Pick up on another device",
    body: "Sign in to save your agenda. Open or reload it on another device to see your latest changes.",
  },
  {
    Icon: Smartphone,
    title: "Keep Karo on your phone",
    body: "Choose Add to Home Screen in Safari or Install app in Chrome. Sign in and connect to the internet to plan your day.",
  },
];
export function Features() {
  return (
    <div className="features">
      <h2>Karo in your pocket</h2>
      <div>
        {features.map(({ Icon, title, body }, i) => (
          <details key={title} name="features" open={i === 0}>
            <summary>
              <Icon size={21} />
              {title}
              <Plus size={19} />
            </summary>
            <p>{body}</p>
          </details>
        ))}
      </div>
    </div>
  );
}
