import { useEffect, useRef } from 'react';
import { FarmHUD } from './components/FarmHUD';
import { FarmStage } from './engine/FarmStage';

export default function App() {
  const stageHostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;

    const stage = new FarmStage(host);
    void stage.init();

    return () => {
      stage.destroy();
    };
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1C5D49]">
      <div ref={stageHostRef} className="h-full w-full" />
      <FarmHUD />
    </main>
  );
}
