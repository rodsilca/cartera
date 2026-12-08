"use client";

import { Button } from "@/components/ui/button";

export default function ApplicationError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="empty-state">
      <h1>Não foi possível abrir esta tela</h1>
      <p>Tente novamente. As análises salvas permanecem no banco local.</p>
      <Button onClick={reset}>Tentar novamente</Button>
    </div>
  );
}
