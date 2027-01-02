import { useEffect, useRef, useState } from 'react';
import { FarmHUD } from './components/FarmHUD';
import { TitleScreen } from './components/TitleScreen';
import { WorldStage } from './engine/WorldStage';
import { useGameStore } from './state/gameStore';

const TITLE_FADE_MS = 580;

export default function App() {
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const gamePhase = useGameStore((s) => s.gamePhase);

  const [titleMounted, setTitleMounted] = useState(() => gamePhase === 'title');
  const [titleExiting, setTitleExiting] = useState(false);

  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;

    const stage = new WorldStage(host);
    void stage.init();

    return () => {
      stage.destroy();
    };
  }, []);

  // Keep the standalone scenic title screen mounted briefly during its crossfade into active play
  useEffect(() => {
    if (gamePhase === 'title') {
      setTitleMounted(true);
      setTitleExiting(false);
      return;
    }

    if (!titleMounted) return;
    setTitleExiting(true);
    const timer = window.setTimeout(() => {
      setTitleMounted(false);
      setTitleExiting(false);
    }, TITLE_FADE_MS);
    return () => window.clearTimeout(timer);
  }, [gamePhase, titleMounted]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#2B1B17]">
      <div ref={stageHostRef} className="h-full w-full" />
      <FarmHUD />
      {titleMounted && <TitleScreen exiting={titleExiting} />}
    </main>
  );
}
