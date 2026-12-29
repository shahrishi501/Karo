import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Demo } from "@/app/home/components/Demo";
import { Templates } from "@/app/home/components/Templates";
import { Features } from "@/app/home/components/Features";
export default function Home() {
  return (
    <main className="welcome">
      <header>
        <Brand />
        <nav aria-label="Explore">
          <a href="#features">Features</a>
          <a href="#templates">Templates</a>
          <Link className="login" href="/sign-in">
            Sign in
          </Link>
        </nav>
      </header>
      <div className="hero">
        <div className="pitch">
          <h1>
            A little help
            <br />
            with{" "}
            <span>
              your day.
              <svg viewBox="0 0 260 22" aria-hidden="true">
                <path d="M4 17Q109 -1 254 10" pathLength="1" />
              </svg>
            </span>
          </h1>
          <p>
            Tell Genie, your AI assistant, what’s on your mind. Get a plan for
            your day and drafts for the messages you’ve been putting off.
          </p>
          <div className="choices">
            <Link href="/sign-up" className="primary">
              Get started <ArrowRight size={19} />
            </Link>
            <Link href="/#features">Watch the demo</Link>
          </div>
        </div>
        <Image
          className="scene"
          alt="Genie, a blue genie conjuring a checklist from a brass lamp"
          width="1200"
          height="800"
          sizes="(max-width: 800px) 90vw, 580px"
          preload
          src="/genie.webp"
        />
      </div>
      <Demo />
      <Templates />
      <Features />
      <div className="closing">
        <img src="/star.svg" alt="" width="52" height="52" />
        <h2>What’s on your mind?</h2>
        <Link className="primary" href="/sign-up">
          Set up Karo <ArrowRight size={18} />
        </Link>
      </div>
      <div className="endlinks">
        <Brand />
        <Link href="/sign-in">Sign in</Link>
        <a href="#templates">Templates</a>
      </div>
    </main>
  );
}
