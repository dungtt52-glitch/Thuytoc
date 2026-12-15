import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import type { AquariumDetailDto } from '@thuytoc/shared-types';
import { AquariumScene } from './AquariumScene';
import { aquariumBus } from './EventBus';
import type { UiPreferences } from '../types/ui';

interface PhaserAquariumCanvasProps {
  aquarium: AquariumDetailDto | null;
  selectedFishId: string | null;
  feedModeFoodId: string | null;
  prefs: UiPreferences;
  onSelectFish: (fishId: string) => void;
  onWaterClickedForFeed: (foodId: string, normX: number) => void;
}

export function PhaserAquariumCanvas({
  aquarium,
  selectedFishId,
  feedModeFoodId,
  prefs,
  onSelectFish,
  onWaterClickedForFeed,
}: PhaserAquariumCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Phaser.Game | null>(null);
  const latestAquariumRef = useRef(aquarium);
  const latestSelectedRef = useRef(selectedFishId);
  const latestPrefsRef = useRef(prefs);
  const onSelectFishRef = useRef(onSelectFish);
  const onWaterFeedRef = useRef(onWaterClickedForFeed);

  latestAquariumRef.current = aquarium;
  latestSelectedRef.current = selectedFishId;
  latestPrefsRef.current = prefs;
  onSelectFishRef.current = onSelectFish;
  onWaterFeedRef.current = onWaterClickedForFeed;

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent,
      width: parent.clientWidth || window.innerWidth,
      height: parent.clientHeight || window.innerHeight,
      backgroundColor: '#07161d',
      antialias: true,
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [AquariumScene],
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    const unsubReady = aquariumBus.on('SCENE_READY', () => {
      aquariumBus.emit('UPDATE_PREFS', latestPrefsRef.current);
      if (latestAquariumRef.current) {
        aquariumBus.emit('SYNC_AQUARIUM', {
          aquarium: latestAquariumRef.current,
          selectedFishId: latestSelectedRef.current,
        });
      }
    });

    const unsubClick = aquariumBus.on('FISH_CLICKED', ({ fishId }) => {
      onSelectFishRef.current(fishId);
    });

    const unsubWater = aquariumBus.on('WATER_CLICKED_FOR_FEED', ({ foodId, normX }) => {
      onWaterFeedRef.current(foodId, normX);
    });

    return () => {
      unsubReady();
      unsubClick();
      unsubWater();
      game.destroy(true);
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (aquarium) {
      aquariumBus.emit('SYNC_AQUARIUM', { aquarium, selectedFishId });
    }
  }, [aquarium, selectedFishId]);

  useEffect(() => {
    aquariumBus.emit('SELECT_FISH_FROM_UI', { fishId: selectedFishId });
  }, [selectedFishId]);

  useEffect(() => {
    aquariumBus.emit('SET_FEED_MODE', { foodId: feedModeFoodId });
  }, [feedModeFoodId]);

  useEffect(() => {
    aquariumBus.emit('UPDATE_PREFS', prefs);
  }, [prefs]);

  return (
    <div
      ref={hostRef}
      className="canvas-layer"
      aria-label="Hồ cá 2.5D THỦY TỘC"
      data-testid="phaser-aquarium-canvas"
    />
  );
}
