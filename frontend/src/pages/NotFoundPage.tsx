import { ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Layout';
import { EmptyState } from '../components/ui/States';

export function NotFoundPage() {
  return (
    <Card>
      <h1 className="sr-only">Página no encontrada</h1>
      <EmptyState
        title="Esta página no existe"
        description="Revisa la dirección o vuelve al panel."
        action={<ButtonLink to="/">Ir al panel</ButtonLink>}
      />
    </Card>
  );
}
