'use client';

import FaceIdKiosk from '@/features/faceid/FaceIdKiosk';

export default function CameraPage() {
  return (
    <main className="mx-auto max-w-5xl p-4">
      <h1 className="mb-4 text-xl font-semibold">Камера — приход и уход</h1>
      <FaceIdKiosk deviceName="Laptop camera" />
    </main>
  );
}
