import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Logo } from '../components/AppLayout';
import { Button } from '../components/ui/Button';
import { controlClass, Field } from '../components/ui/Field';
import { errorMessage } from '../components/ui/States';

const schema = z.object({
  email: z.string().trim().min(1, 'Escribe tu correo').pipe(z.email('El correo no es válido')),
  password: z.string().min(1, 'Escribe tu contraseña'),
});
type LoginForm = z.infer<typeof schema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setServerError(null);
    try {
      await login(email, password);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    } catch (error) {
      setServerError(
        error instanceof ApiError && error.status === 429
          ? 'Demasiados intentos. Espera un minuto antes de volver a intentarlo.'
          : errorMessage(error),
      );
    }
  });

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_minmax(28rem,36rem)]">
      {/* Panel de marca (solo en pantallas grandes) */}
      <section
        aria-hidden="true"
        className="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col lg:justify-between"
      >
        <span className="flex items-center gap-2 text-lg font-semibold">
          <svg viewBox="0 0 32 32" className="size-8">
            <rect width="32" height="32" rx="7" className="fill-brand-600" />
            <path d="M8 11h16v4H8zM8 17h10v4H8z" fill="#fff" />
          </svg>
          StockPyme
        </span>
        <div>
          <p className="max-w-md text-4xl leading-tight font-semibold tracking-tight">
            Lo que hay en la bodega, en el momento en que lo vendes.
          </p>
          <p className="mt-4 max-w-md text-white/75">
            Inventario y pedidos para la ferretería: nada de vender productos agotados ni de
            adivinar cuándo reponer.
          </p>
        </div>
        <div className="grid grid-cols-6 gap-2 opacity-35">
          {Array.from({ length: 18 }, (_, i) => (
            <span
              key={i}
              className={`h-10 rounded-control ${i % 5 === 0 ? 'bg-brand-500' : 'bg-white/20'}`}
            />
          ))}
        </div>
      </section>

      <div className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Iniciar sesión</h1>
          <p className="mt-1 mb-6 text-sm text-ink-muted">
            Usa la cuenta que te asignó el administrador.
          </p>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <Field label="Correo" error={errors.email?.message} required>
              <input
                type="email"
                autoComplete="username"
                className={controlClass}
                {...register('email')}
              />
            </Field>
            <Field label="Contraseña" error={errors.password?.message} required>
              <input
                type="password"
                autoComplete="current-password"
                className={controlClass}
                {...register('password')}
              />
            </Field>
            {serverError && (
              <p
                role="alert"
                className="rounded-control border border-danger-700/30 bg-danger-50 px-3 py-2 text-sm text-danger-700"
              >
                {serverError}
              </p>
            )}
            <Button type="submit" loading={isSubmitting} className="mt-2 w-full">
              {isSubmitting ? 'Ingresando…' : 'Ingresar'}
            </Button>
          </form>

          <p className="mt-10 text-xs text-ink-muted">
            Proyecto académico · Ferretería El Tornillo es un negocio ficticio y todos los datos son
            de prueba.
          </p>
        </div>
      </div>
    </main>
  );
}
