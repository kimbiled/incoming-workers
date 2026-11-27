'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FaceLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

type Gaze = {
  looking: boolean;
  label: string;
  pupils: { x: number; y: number }[];
};
const INITIAL: Gaze = { looking: false, label: 'Загружаем детектор взгляда...', pupils: [] };

// Iris centres are an approximation of pupil positions, not screen coordinates.
export function estimateGaze(points: NormalizedLandmark[], aspect: number): Gaze {
  if (points.length < 478) return { looking: false, label: 'Глаза не видны', pupils: [] };
  const pupils = [points[468], points[473]];
  const distance = (a: NormalizedLandmark, b: NormalizedLandmark) =>
    Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const eyes = [[33, 133, 159, 145, 468], [362, 263, 386, 374, 473]];
  const ratios = eyes.map(([a, b, top, bottom, iris]) => {
    const start = points[a];
    const end = points[b];
    const dx = (end.x - start.x) * aspect;
    const dy = end.y - start.y;
    const length2 = dx * dx + dy * dy;
    return {
      x: (((points[iris].x - start.x) * aspect) * dx + (points[iris].y - start.y) * dy) / Math.max(length2, 1e-8),
      y: (points[iris].y - points[top].y) / Math.max(points[bottom].y - points[top].y, 1e-8),
      open: distance(points[top], points[bottom]) / Math.max(distance(start, end), 1e-8),
    };
  });
  const nose = points[1];
  const eyeMidX = (points[33].x + points[263].x) / 2;
  const eyeSpan = Math.abs(points[263].x - points[33].x);
  const turned = Math.abs(nose.x - eyeMidX) / Math.max(eyeSpan, 1e-8) > 0.23;
  const looking = !turned && ratios.every((eye) => eye.open > 0.12 && eye.x > 0.28 && eye.x < 0.72 && eye.y > 0.15 && eye.y < 0.85);
  const horizontal = (ratios[0].x + ratios[1].x) / 2;
  const vertical = (ratios[0].y + ratios[1].y) / 2;
  const label = looking ? 'Взгляд на экран' : turned ? 'Голова повёрнута' : ratios.some((eye) => eye.open <= 0.12)
    ? 'Глаза закрыты' : horizontal < 0.28 ? 'Взгляд влево' : horizontal > 0.72 ? 'Взгляд вправо'
      : vertical < 0.15 ? 'Взгляд вверх' : vertical > 0.85 ? 'Взгляд вниз' : 'Посмотрите на экран';
  return { looking, label, pupils };
}

export function useGazeTracking(videoRef: RefObject<HTMLVideoElement | null>) {
  const [gaze, setGaze] = useState<Gaze>(INITIAL);
  const attentionRef = useRef({ looking: false, lastSeen: 0, since: 0 });
  useEffect(() => {
    let alive = true;
    let detector: FaceLandmarker | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let lastVideoTime = -1;
    async function start() {
      try {
        const { FaceLandmarker, FilesetResolver } = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks('/mediapipe');
        const instance = await FaceLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate: 'CPU' },
          runningMode: 'VIDEO', numFaces: 2,
        });
        if (!alive) { instance.close(); return; }
        detector = instance;
        tick();
      } catch {
        if (alive) setGaze({ looking: false, label: 'Детектор взгляда недоступен. Перезагрузите страницу.', pupils: [] });
      }
    }
    function tick() {
      if (!alive || !detector) return;
      const video = videoRef.current;
      try {
        if (video && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
          lastVideoTime = video.currentTime;
          const result = detector.detectForVideo(video, performance.now());
          const next = result.faceLandmarks.length === 1
            ? estimateGaze(result.faceLandmarks[0], video.videoWidth / video.videoHeight)
            : { looking: false, label: result.faceLandmarks.length > 1 ? 'В кадре несколько лиц' : 'Лицо не видно', pupils: [] };
          const now = performance.now();
          const attention = attentionRef.current;
          attention.since = next.looking ? (attention.looking ? attention.since : now) : 0;
          attention.looking = next.looking;
          if (next.looking) attention.lastSeen = now;
          setGaze(next);
        }
      } catch {
        attentionRef.current = { looking: false, lastSeen: 0, since: 0 };
        setGaze({ looking: false, label: 'Ошибка отслеживания взгляда', pupils: [] });
      }
      timer = setTimeout(tick, 100);
    }
    void start();
    return () => { alive = false; clearTimeout(timer); detector?.close(); };
  }, [videoRef]);
  const isAttentive = () => {
    const a = attentionRef.current;
    return a.looking && performance.now() - a.lastSeen < 400 && performance.now() - a.since >= 300;
  };
  const isLookingAway = () => performance.now() - attentionRef.current.lastSeen > 500;
  return { gaze, isAttentive, isLookingAway };
}
