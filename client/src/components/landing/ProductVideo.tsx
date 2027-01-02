/** The product video beside the words given as children, with its four chapters in a row below: the "how it works". */
import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

const CHAPTERS = [
  { at: 0, end: 14.8, title: "Many jobs, no reply", text: "One CV sent everywhere gets lost." },
  { at: 14.8, end: 22.8, title: "Give Hexa your CV", text: "It finds the jobs that fit you." },
  { at: 22.8, end: 31.8, title: "It writes and sends", text: "A CV and email for each job, from your Gmail." },
  { at: 31.8, end: 44.8, title: "Your accounts stay safe", text: "It never signs in to LinkedIn, Naukri or Indeed." },
];

/** The video in words, for people who read instead of watch. Same words as scripts/video/script.json; the part on accounts is shown, not spoken. */
export const SPOKEN =
  "You applied to two hundred jobs. Not one interview call. It's not only you. In Indeed's fresher hiring report, sixty-one percent said they rarely hear back. One CV, sent to every job, gets lost in the pile. So give your CV to Hexa. Just once. Hexa finds the jobs that fit you, and skips the ones that don't. Every job gets its own CV, and its own email. It goes from your own Gmail, at the hour you pick. Or right now. Your accounts stay safe: Hexa never signs in to your LinkedIn, Naukri or Indeed, and it can't read your Gmail inbox. You prepare for the interview. So when a company calls, you're ready. HexaCV. Start free today.";

export default function ProductVideo({ children }: { children: React.ReactNode }) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A browser may refuse, as in battery saver. The play button is there for that.
    video.current?.play().catch(() => {});
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  /** Browsers only autoplay a silent video, so the voice starts on a press, from the first word. */
  const toggleSound = () => {
    const el = video.current;
    if (!el) return;
    el.muted = sound;
    if (!sound) {
      el.currentTime = 0;
      el.play().catch(() => {});
    }
    setSound(!sound);
  };
  const jump = (at: number) => {
    const el = video.current;
    if (!el) return;
    el.currentTime = at ? at + 0.3 : 0;
    el.play().catch(() => {});
  };

  return (
    <div id="how-it-works" className="grid scroll-mt-20 items-center gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.16fr)] lg:gap-y-7">
      {children}
      {/* Narrower on a short window, so the steps below stay in view. */}
      <figure className="relative m-0 w-full overflow-hidden rounded-2xl border-[3px] border-coal bg-coal lg:max-w-[calc((100svh-18rem)*16/9)] lg:justify-self-end lg:rounded-[1.75rem]">
        <video
          ref={video}
          className="block aspect-video w-full"
          poster="/video/hexacv-tour.jpg"
          width={1280}
          height={720}
          muted={!sound}
          loop={!sound}
          playsInline
          preload="metadata"
          aria-label="Forty-five second tour of HexaCV. The words are written under the video."
          onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        >
          <source src="/video/hexacv-tour.mp4?v=2" type="video/mp4" />
        </video>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the video" : "Play the video"}
          className="hx-press absolute bottom-3 left-3 grid size-11 place-items-center rounded-full bg-white text-coal shadow-[0_6px_18px_-6px_rgb(16_32_26/0.6)] outline-none hover:bg-sun focus-visible:ring-4 focus-visible:ring-sun"
        >
          {playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={toggleSound}
          aria-label={sound ? "Sound off" : "Play with sound"}
          className="hx-press absolute bottom-3 left-[4.25rem] flex h-11 items-center gap-2 rounded-full bg-sun px-4 text-[15px] font-bold text-coal shadow-[0_6px_18px_-6px_rgb(16_32_26/0.6)] outline-none hover:bg-white focus-visible:ring-4 focus-visible:ring-white"
        >
          {sound ? <VolumeX className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
          <span className="sm:hidden">{sound ? "Off" : "Sound"}</span>
          <span className="hidden sm:inline">{sound ? "Sound off" : "Play with sound"}</span>
        </button>
      </figure>
      <ol className="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-1 p-0 lg:col-span-2 lg:grid-cols-4 lg:gap-x-7">
        {CHAPTERS.map(({ at, end, title, text }) => {
          const on = time >= at && time < end;
          return (
            <li key={at}>
              <button
                type="button"
                onClick={() => jump(at)}
                aria-current={on || undefined}
                className="group grid min-h-14 w-full content-start gap-1 rounded-md pt-1 text-left text-white outline-none focus-visible:ring-4 focus-visible:ring-sun"
              >
                <span className="block h-[3px] overflow-hidden rounded bg-white/30" aria-hidden>
                  <span
                    className="block h-full origin-left bg-sun transition-transform duration-300 ease-linear"
                    style={{ transform: `scaleX(${time >= end ? 1 : on ? (time - at) / (end - at) : 0})` }}
                  />
                </span>
                <span className={cn("loud mt-1.5 text-base leading-tight group-hover:text-sun sm:text-lg", on ? "font-extrabold" : "font-semibold")}>{title}</span>
                <span className="hidden text-[15px] leading-snug text-white sm:block">{text}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
